import { describe, expect, it } from 'vitest';
import { formatAxisLabel, formatCrosshairTime, zonedParts } from './time-format';

const IST = 330;
const t = (y: number, mo: number, d: number, h: number, mi: number) =>
  Date.UTC(y, mo - 1, d, h, mi);

describe('time formatting (IST)', () => {
  it('converts UTC to IST wall-clock parts', () => {
    const p = zonedParts(t(2026, 11, 27, 3, 45), IST);
    expect([p.day, p.month, p.hour, p.minute, p.weekday]).toEqual([27, 10, 9, 15, 5]);
  });

  it('rolls the date over at IST midnight, not UTC midnight', () => {
    expect(zonedParts(t(2026, 11, 26, 18, 30), IST).day).toBe(27);
  });

  it('intraday labels: time normally, date when the day changes', () => {
    const a = t(2026, 11, 27, 4, 0);
    const b = t(2026, 11, 30, 3, 45);
    expect(formatAxisLabel(a, t(2026, 11, 27, 3, 45), true, IST)).toBe('09:30');
    expect(formatAxisLabel(b, a, true, IST)).toBe('30 Nov');
    expect(formatAxisLabel(a, undefined, true, IST)).toBe('27 Nov');
  });

  it('daily labels: day number, month on rollover, year on new year', () => {
    expect(formatAxisLabel(t(2026, 11, 20, 4, 0), t(2026, 11, 19, 4, 0), false, IST)).toBe('20');
    expect(formatAxisLabel(t(2026, 12, 1, 4, 0), t(2026, 11, 30, 4, 0), false, IST)).toBe('Dec');
    expect(formatAxisLabel(t(2027, 1, 4, 4, 0), t(2026, 12, 31, 4, 0), false, IST)).toBe('2027');
  });

  it('crosshair labels include weekday and 2-digit year', () => {
    expect(formatCrosshairTime(t(2026, 11, 27, 9, 45), true, IST)).toBe("Fri 27 Nov '26  15:15");
    expect(formatCrosshairTime(t(2026, 11, 27, 9, 45), false, IST)).toBe("Fri 27 Nov '26");
  });
});
