import { describe, expect, it } from 'vitest';
import type { Bar } from '@tickmark/domain';
import { aggregateBars, bucketStart } from './aggregate';
import { sessionOpenMs } from './calendar';
import { validateBars } from './validate';

const DAY = '2026-11-27';
const open = sessionOpenMs(DAY);
const min = (n: number, o = 100, h = 101, l = 99, c = 100.5, v = 10): Bar => ({
  t: open + n * 60_000,
  o,
  h,
  l,
  c,
  v,
});

describe('bucketStart', () => {
  it('anchors intraday buckets to the 09:15 open', () => {
    expect(bucketStart(open + 7 * 60_000, '5m')).toBe(open + 5 * 60_000);
    expect(bucketStart(open + 59 * 60_000, '1h')).toBe(open);
    expect(bucketStart(open + 60 * 60_000, '1h')).toBe(open + 3_600_000);
  });
  it('stamps daily bars at the session open', () => {
    expect(bucketStart(open + 200 * 60_000, '1D')).toBe(open);
  });
});

describe('aggregateBars', () => {
  it('builds correct OHLCV for a 5m bucket', () => {
    const bars = [
      min(0, 100, 102, 99, 101, 5),
      min(1, 101, 105, 100, 104, 7),
      min(2, 104, 106, 103, 103.5, 3),
      min(3, 103.5, 104, 98, 99, 4),
      min(4, 99, 100, 97, 98, 6),
      min(5, 98, 99, 96, 97, 1),
    ];
    const { bars: out, issues } = aggregateBars(bars, '5m');
    expect(issues).toEqual([]);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ t: open, o: 100, h: 106, l: 97, c: 98, v: 25 });
    expect(out[1]).toEqual({ t: open + 300_000, o: 98, h: 99, l: 96, c: 97, v: 1 });
  });

  it('keeps the last 1h bucket partial (15:15–15:30) and never spans sessions', () => {
    const day2 = '2026-11-30';
    const bars: Bar[] = [];
    for (let m = 0; m < 375; m++) bars.push(min(m));
    for (let m = 0; m < 375; m++) bars.push({ ...min(m), t: sessionOpenMs(day2) + m * 60_000 });
    const { bars: hourly } = aggregateBars(bars, '1h');
    expect(hourly).toHaveLength(14); // 7 buckets per session: 6 full hours + one 15-minute stub
    expect(hourly[6]!.t).toBe(open + 6 * 3_600_000);
    expect(hourly[6]!.v).toBe(15 * 10);
    expect(hourly[7]!.t).toBe(sessionOpenMs(day2));
    const { bars: daily } = aggregateBars(bars, '1D');
    expect(daily.map((b) => b.v)).toEqual([3750, 3750]);
  });

  it('does not fabricate bars for missing minutes', () => {
    const { bars: out } = aggregateBars([min(0), min(4)], '5m');
    expect(out).toHaveLength(1);
    expect(out[0]!.v).toBe(20);
  });

  it('reports and skips duplicates, out-of-order, malformed and out-of-session bars', () => {
    const outside: Bar = { ...min(0), t: open - 60_000 };
    const bad: Bar = { ...min(2), h: 50 };
    const { bars: out, issues } = aggregateBars(
      [outside, min(0), min(0), min(2), min(1), bad],
      '1m',
    );
    expect(out.map((b) => b.t)).toEqual([open, open + 120_000]);
    expect(issues.map((i) => i.kind).sort()).toEqual(
      ['duplicate', 'malformed', 'out_of_order', 'outside_session'].sort(),
    );
  });

  it('is a pure function of its input (no mutation)', () => {
    const input = [min(0), min(1)];
    const snapshot = JSON.stringify(input);
    aggregateBars(input, '5m');
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('validateBars', () => {
  it('detects intra-session gaps but not the overnight break', () => {
    const next = sessionOpenMs('2026-11-30');
    const issues = validateBars([min(0), min(1), min(5), { ...min(0), t: next }]);
    expect(issues).toEqual([{ kind: 'gap', t: open + 2 * 60_000, gapMs: 3 * 60_000 }]);
  });
});
