import type { Bar, Instrument } from '@tickmark/domain';
import { aggregateBars } from '../aggregate';
import {
  NSE_CASH_SESSION,
  createCalendar,
  sessionOpenMs,
  toDateKey,
  type TradingCalendar,
} from '../calendar';
import {
  UnknownInstrumentError,
  type BarsRequest,
  type BarsResult,
  type MarketDataProvider,
} from '../provider';
import { evaluateStaleness } from '../staleness';
import { MOCK_INSTRUMENTS, type MockInstrumentSpec } from './instruments';
import { gaussian, hashString, mulberry32 } from './prng';

const MINUTES_PER_SESSION = NSE_CASH_SESSION.closeMin - NSE_CASH_SESSION.openMin; // 375
const HISTORY_DAYS = 260;
/** Price walk starts here so a given (symbol, date) always produces the same bars. */
const ORIGIN_DAY = '2025-01-01';

export interface MockProviderOptions {
  now?: () => number;
  calendar?: TradingCalendar;
}

const roundToTick = (p: number, tick: number) => Math.max(tick, Math.round(p / tick) * tick);

/** U-shaped intraday volume profile: heavier at the open and close. */
const volumeShape = (minute: number) => {
  const x = minute / (MINUTES_PER_SESSION - 1);
  return 0.6 + 1.6 * Math.pow(2 * x - 1, 2);
};

function generateDay(spec: MockInstrumentSpec, dayKey: string, startPrice: number): Bar[] {
  const rand = mulberry32(hashString(`${spec.id}|${dayKey}`));
  const open = sessionOpenMs(dayKey);
  const sigma = spec.dailyVol / Math.sqrt(MINUTES_PER_SESSION);
  const gap = gaussian(rand) * spec.dailyVol * 0.35;
  let prev = startPrice * Math.exp(gap);
  const bars: Bar[] = [];

  for (let m = 0; m < MINUTES_PER_SESSION; m++) {
    const o = roundToTick(prev, spec.tickSize);
    const c = roundToTick(o * Math.exp(gaussian(rand) * sigma), spec.tickSize);
    const wickUp = Math.abs(gaussian(rand)) * sigma * 0.5;
    const wickDn = Math.abs(gaussian(rand)) * sigma * 0.5;
    const h = roundToTick(Math.max(o, c) * (1 + wickUp), spec.tickSize);
    const l = roundToTick(Math.min(o, c) * (1 - wickDn), spec.tickSize);
    const v = Math.round(spec.avgMinuteVolume * volumeShape(m) * Math.exp(gaussian(rand) * 0.35));
    bars.push({ t: open + m * 60_000, o, h: Math.max(h, o, c), l: Math.min(l, o, c), c, v });
    prev = c;
  }
  return bars;
}

/**
 * Deterministic, clearly-synthetic provider used for development, tests and demos.
 * It honours the real provider contract: trading calendar, session boundaries, completed-bar
 * semantics and staleness. It must never be presented to users as exchange data.
 */
export class MockMarketDataProvider implements MarketDataProvider {
  private readonly now: () => number;
  private readonly calendar: TradingCalendar;
  private readonly cache = new Map<string, Bar[]>();

  constructor(opts: MockProviderOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.calendar = opts.calendar ?? createCalendar();
  }

  async listInstruments(): Promise<Instrument[]> {
    return MOCK_INSTRUMENTS.map(stripSpec);
  }

  async getInstrument(id: string): Promise<Instrument | null> {
    const spec = MOCK_INSTRUMENTS.find((i) => i.id === id);
    return spec ? stripSpec(spec) : null;
  }

  async searchInstruments(query: string, limit = 20): Promise<Instrument[]> {
    const q = query.trim().toLowerCase();
    const all = MOCK_INSTRUMENTS.map(stripSpec);
    if (!q) return all.slice(0, limit);
    const score = (i: Instrument) => {
      const sym = i.symbol.toLowerCase();
      if (sym === q) return 0;
      if (sym.startsWith(q)) return 1;
      if (i.name.toLowerCase().includes(q) || sym.includes(q)) return 2;
      return -1;
    };
    return all
      .map((i) => [i, score(i)] as const)
      .filter(([, s]) => s >= 0)
      .sort((a, b) => a[1] - b[1] || a[0].symbol.localeCompare(b[0].symbol))
      .slice(0, limit)
      .map(([i]) => i);
  }

  async getBars(req: BarsRequest): Promise<BarsResult> {
    const spec = MOCK_INSTRUMENTS.find((i) => i.id === req.instrumentId);
    if (!spec) throw new UnknownInstrumentError(req.instrumentId);
    const now = this.now();

    const minutes = this.minuteBars(spec, now);
    const { bars: aggregated, issues } = aggregateBars(minutes, req.timeframe);
    // A bucket is only returned once its first bar exists; the newest bucket may be in progress.
    const bounded =
      req.before === undefined ? aggregated : aggregated.filter((b) => b.t < req.before!);
    const bars = bounded.slice(-Math.max(0, req.count));

    const staleness = evaluateStaleness({
      lastBarT: bars.at(-1)?.t,
      now,
      timeframe: req.timeframe,
      calendar: this.calendar,
    });
    return {
      instrumentId: spec.id,
      timeframe: req.timeframe,
      bars,
      source: 'synthetic-demo',
      synthetic: true,
      asOf: now,
      stale: staleness.stale,
      ...(staleness.reason ? { staleReason: staleness.reason } : {}),
      issues,
    };
  }

  /** 1-minute bars for the last HISTORY_DAYS trading days, completed bars only. */
  private minuteBars(spec: MockInstrumentSpec, now: number): Bar[] {
    const today = toDateKey(now);
    const lastDay =
      this.calendar.isTradingDay(today) && now >= sessionOpenMs(today)
        ? today
        : this.calendar.previousTradingDay(today);
    const cacheKey = `${spec.id}|${lastDay}`;
    const full = this.cache.get(cacheKey) ?? this.buildHistory(spec, lastDay);
    this.cache.set(cacheKey, full);
    // Drop bars that have not completed yet (matters only for the in-progress session).
    let end = full.length;
    while (end > 0 && full[end - 1]!.t + 60_000 > now) end--;
    return end === full.length ? full : full.slice(0, end);
  }

  private buildHistory(spec: MockInstrumentSpec, lastDay: string): Bar[] {
    const days = this.calendar.tradingDaysEndingAt(lastDay, 600).filter((d) => d >= ORIGIN_DAY);
    const keep = new Set(days.slice(-HISTORY_DAYS));
    const out: Bar[] = [];
    let price = spec.basePrice;
    for (const day of days) {
      const bars = generateDay(spec, day, price);
      price = bars[bars.length - 1]!.c;
      if (keep.has(day)) out.push(...bars);
    }
    return out;
  }
}

/** Public instrument record without the generator parameters. */
function stripSpec(s: MockInstrumentSpec): Instrument {
  return {
    id: s.id,
    exchange: s.exchange,
    segment: s.segment,
    symbol: s.symbol,
    name: s.name,
    currency: s.currency,
    tickSize: s.tickSize,
    lotSize: s.lotSize,
    validFrom: s.validFrom,
  };
}
