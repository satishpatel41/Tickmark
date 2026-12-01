/**
 * IST (UTC+05:30, no DST) calendar helpers. All timestamps are epoch ms UTC;
 * "date keys" are IST calendar dates formatted `YYYY-MM-DD`.
 *
 * Holidays are INJECTED. The exchange publishes the official list each year; this package
 * never hardcodes one (see docs/03-database-schema.md `trading_calendar`).
 */
export const IST_OFFSET_MS = 330 * 60_000;

export type DateKey = string;

export interface SessionSpec {
  /** Minutes since IST midnight. */
  openMin: number;
  closeMin: number;
}

/** NSE/BSE cash-market continuous session, 09:15–15:30 IST. */
export const NSE_CASH_SESSION: SessionSpec = { openMin: 9 * 60 + 15, closeMin: 15 * 60 + 30 };

export function toDateKey(tsMs: number): DateKey {
  const d = new Date(tsMs + IST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseKey(key: DateKey): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) throw new RangeError(`Invalid date key: ${key}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function dateKeyToMidnightMs(key: DateKey): number {
  const [y, m, d] = parseKey(key);
  return Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
}

export function sessionOpenMs(key: DateKey, s: SessionSpec = NSE_CASH_SESSION): number {
  return dateKeyToMidnightMs(key) + s.openMin * 60_000;
}

export function sessionCloseMs(key: DateKey, s: SessionSpec = NSE_CASH_SESSION): number {
  return dateKeyToMidnightMs(key) + s.closeMin * 60_000;
}

/** 0 = Sunday … 6 = Saturday, for the IST calendar date. */
export function dayOfWeek(key: DateKey): number {
  const [y, m, d] = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(key: DateKey, n: number): DateKey {
  const [y, m, d] = parseKey(key);
  return toDateKey(Date.UTC(y, m - 1, d + n) - IST_OFFSET_MS + 12 * 3_600_000);
}

export interface TradingCalendar {
  isTradingDay(key: DateKey): boolean;
  /** Latest trading day strictly before `key`. */
  previousTradingDay(key: DateKey): DateKey;
  /** Earliest trading day strictly after `key`. */
  nextTradingDay(key: DateKey): DateKey;
  /** The `n` trading days ending at or before `key`, oldest first. */
  tradingDaysEndingAt(key: DateKey, n: number): DateKey[];
}

/** Weekends are always closed; `holidays` are additional exchange holidays (IST date keys). */
export function createCalendar(holidays: Iterable<DateKey> = []): TradingCalendar {
  const holidaySet = new Set(holidays);
  const isTradingDay = (key: DateKey): boolean => {
    const dow = dayOfWeek(key);
    return dow !== 0 && dow !== 6 && !holidaySet.has(key);
  };
  const previousTradingDay = (key: DateKey): DateKey => {
    let k = addDays(key, -1);
    while (!isTradingDay(k)) k = addDays(k, -1);
    return k;
  };
  const nextTradingDay = (key: DateKey): DateKey => {
    let k = addDays(key, 1);
    while (!isTradingDay(k)) k = addDays(k, 1);
    return k;
  };
  const tradingDaysEndingAt = (key: DateKey, n: number): DateKey[] => {
    const out: DateKey[] = [];
    let k = isTradingDay(key) ? key : previousTradingDay(key);
    while (out.length < n) {
      out.push(k);
      k = previousTradingDay(k);
    }
    return out.reverse();
  };
  return { isTradingDay, previousTradingDay, nextTradingDay, tradingDaysEndingAt };
}

export type SessionState =
  | { state: 'open' }
  | { state: 'closed'; reason: 'weekend' | 'holiday' | 'before_open' | 'after_close' };

export function sessionStatus(
  nowMs: number,
  cal: TradingCalendar,
  session: SessionSpec = NSE_CASH_SESSION,
): SessionState {
  const key = toDateKey(nowMs);
  if (!cal.isTradingDay(key)) {
    const weekend = [0, 6].includes(dayOfWeek(key));
    return { state: 'closed', reason: weekend ? 'weekend' : 'holiday' };
  }
  if (nowMs < sessionOpenMs(key, session)) return { state: 'closed', reason: 'before_open' };
  if (nowMs >= sessionCloseMs(key, session)) return { state: 'closed', reason: 'after_close' };
  return { state: 'open' };
}
