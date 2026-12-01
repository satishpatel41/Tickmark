import { describe, expect, it } from 'vitest';
import {
  addDays,
  createCalendar,
  dateKeyToMidnightMs,
  dayOfWeek,
  sessionCloseMs,
  sessionOpenMs,
  sessionStatus,
  toDateKey,
} from './calendar';

describe('IST date handling', () => {
  it('maps UTC instants to the IST calendar date', () => {
    // 2026-11-26 18:29:59 UTC is 23:59:59 IST (still the 26th); one second later is the 27th.
    expect(toDateKey(Date.UTC(2026, 10, 26, 18, 29, 59))).toBe('2026-11-26');
    expect(toDateKey(Date.UTC(2026, 10, 26, 18, 30, 0))).toBe('2026-11-27');
  });

  it('places the NSE session at 09:15–15:30 IST (03:45–10:00 UTC)', () => {
    expect(sessionOpenMs('2026-11-27')).toBe(Date.UTC(2026, 10, 27, 3, 45));
    expect(sessionCloseMs('2026-11-27')).toBe(Date.UTC(2026, 10, 27, 10, 0));
    expect(dateKeyToMidnightMs('2026-11-27')).toBe(Date.UTC(2026, 10, 26, 18, 30));
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayOfWeek('2026-11-28')).toBe(6); // Saturday
  });
});

describe('trading calendar', () => {
  const cal = createCalendar(['2026-11-24']);

  it('treats weekends and injected holidays as closed', () => {
    expect(cal.isTradingDay('2026-11-27')).toBe(true);
    expect(cal.isTradingDay('2026-11-28')).toBe(false);
    expect(cal.isTradingDay('2026-11-24')).toBe(false);
  });

  it('finds adjacent trading days', () => {
    expect(cal.previousTradingDay('2026-11-30')).toBe('2026-11-27');
    expect(cal.nextTradingDay('2026-11-27')).toBe('2026-11-30');
    expect(cal.previousTradingDay('2026-11-25')).toBe('2026-11-23'); // skips the holiday
  });

  it('lists the last n trading days oldest-first', () => {
    expect(cal.tradingDaysEndingAt('2026-11-28', 3)).toEqual([
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
    ]);
  });
});

describe('sessionStatus', () => {
  const cal = createCalendar(['2026-11-24']);
  const ist = (d: string, h: number, m: number) =>
    sessionOpenMs(d) - (9 * 60 + 15) * 60_000 + (h * 60 + m) * 60_000;

  it('reports open, before_open, after_close, weekend and holiday', () => {
    expect(sessionStatus(ist('2026-11-27', 9, 14), cal)).toEqual({
      state: 'closed',
      reason: 'before_open',
    });
    expect(sessionStatus(ist('2026-11-27', 9, 15), cal)).toEqual({ state: 'open' });
    expect(sessionStatus(ist('2026-11-27', 15, 29), cal)).toEqual({ state: 'open' });
    expect(sessionStatus(ist('2026-11-27', 15, 30), cal)).toEqual({
      state: 'closed',
      reason: 'after_close',
    });
    expect(sessionStatus(ist('2026-11-28', 11, 0), cal)).toEqual({
      state: 'closed',
      reason: 'weekend',
    });
    expect(sessionStatus(ist('2026-11-24', 11, 0), cal)).toEqual({
      state: 'closed',
      reason: 'holiday',
    });
  });
});
