import { describe, expect, it } from 'vitest';
import { createCalendar, sessionOpenMs } from './calendar';
import { evaluateStaleness } from './staleness';

const cal = createCalendar();
const at = (day: string, minutesAfterOpen: number) =>
  sessionOpenMs(day) + minutesAfterOpen * 60_000;

describe('evaluateStaleness', () => {
  it('is fresh on a weekend when the last bar is Friday’s close', () => {
    const r = evaluateStaleness({
      lastBarT: at('2026-11-27', 374),
      now: at('2026-11-28', 120),
      timeframe: '1m',
      calendar: cal,
    });
    expect(r.stale).toBe(false);
  });

  it('is stale when a whole trading day is missing', () => {
    const r = evaluateStaleness({
      lastBarT: at('2026-11-26', 374),
      now: at('2026-11-30', 600),
      timeframe: '15m',
      calendar: cal,
    });
    expect(r.stale).toBe(true);
    expect(r.reason).toContain('2026-11-26');
  });

  it('flags a lagging live feed during the session but not a fresh one', () => {
    const now = at('2026-11-30', 100);
    expect(
      evaluateStaleness({ lastBarT: at('2026-11-30', 98), now, timeframe: '1m', calendar: cal })
        .stale,
    ).toBe(false);
    expect(
      evaluateStaleness({ lastBarT: at('2026-11-30', 90), now, timeframe: '1m', calendar: cal })
        .stale,
    ).toBe(true);
  });

  it('treats a pre-open morning as expecting the previous trading day', () => {
    const r = evaluateStaleness({
      lastBarT: at('2026-11-27', 374),
      now: sessionOpenMs('2026-11-30') - 30 * 60_000,
      timeframe: '5m',
      calendar: cal,
    });
    expect(r.stale).toBe(false);
  });

  it('reports no data and future-dated bars as stale', () => {
    expect(
      evaluateStaleness({ lastBarT: undefined, now: 0, timeframe: '1D', calendar: cal }).stale,
    ).toBe(true);
    expect(
      evaluateStaleness({
        lastBarT: at('2026-12-01', 0),
        now: at('2026-11-30', 10),
        timeframe: '1D',
        calendar: cal,
      }).reason,
    ).toContain('future');
  });
});
