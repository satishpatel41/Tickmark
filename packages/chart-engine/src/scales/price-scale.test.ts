import { describe, expect, it } from 'vitest';
import {
  PriceScale,
  decimalsForTick,
  formatIndian,
  formatVolumeIndian,
  niceTicks,
} from './price-scale';

describe('formatting', () => {
  it('uses Indian digit grouping', () => {
    expect(formatIndian(1234567.5, 2)).toBe('12,34,567.50');
    expect(formatIndian(24000, 0)).toBe('24,000');
  });
  it('derives decimals from tick size', () => {
    expect(decimalsForTick(0.05)).toBe(2);
    expect(decimalsForTick(0.01)).toBe(2);
    expect(decimalsForTick(0.5)).toBe(1);
    expect(decimalsForTick(1)).toBe(0);
    expect(decimalsForTick(0)).toBe(0);
  });
  it('formats volume in K / L / Cr', () => {
    expect(formatVolumeIndian(950)).toBe('950');
    expect(formatVolumeIndian(12_500)).toBe('12.50 K');
    expect(formatVolumeIndian(2_500_000)).toBe('25.00 L');
    expect(formatVolumeIndian(31_000_000)).toBe('3.10 Cr');
  });
});

describe('niceTicks', () => {
  it('produces 1-2-5 style steps inside the range', () => {
    expect(niceTicks(0, 100, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(1001, 1049, 5)).toEqual([1010, 1020, 1030, 1040]);
  });
  it('returns nothing for degenerate ranges', () => {
    expect(niceTicks(5, 5, 5)).toEqual([]);
    expect(niceTicks(0, 10, 1)).toEqual([]);
  });
  it('avoids floating-point noise', () => {
    expect(niceTicks(0.1, 0.5, 4)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
  });
});

describe('PriceScale', () => {
  const make = (mode: 'linear' | 'log' | 'percent') => {
    const s = new PriceScale(2, 0);
    s.mode = mode;
    s.setHeight(400);
    return s;
  };

  it('linear: maps range ends to pane edges and round-trips', () => {
    const s = make('linear');
    s.autoscale(100, 200);
    expect(s.priceToY(200)).toBeCloseTo(0);
    expect(s.priceToY(100)).toBeCloseTo(400);
    expect(s.yToPrice(s.priceToY(137.5))).toBeCloseTo(137.5);
  });

  it('log: equal ratios have equal pixel distance', () => {
    const s = make('log');
    s.autoscale(100, 400);
    const d1 = s.priceToY(100) - s.priceToY(200);
    const d2 = s.priceToY(200) - s.priceToY(400);
    expect(d1).toBeCloseTo(d2);
    expect(s.yToPrice(s.priceToY(250))).toBeCloseTo(250);
  });

  it('log falls back to linear for non-positive prices', () => {
    const s = make('log');
    s.autoscale(-5, 5);
    expect(Number.isFinite(s.priceToY(0))).toBe(true);
    expect(s.priceToY(0)).toBeCloseTo(200);
  });

  it('percent: base maps to 0% and labels carry a sign', () => {
    const s = make('percent');
    s.autoscale(95, 110, 100);
    expect(s.format(100)).toBe('+0.00%');
    expect(s.format(110)).toBe('+10.00%');
    expect(s.format(95)).toBe('-5.00%');
    expect(s.yToPrice(s.priceToY(105))).toBeCloseTo(105);
  });

  it('expands a flat range instead of dividing by zero', () => {
    const s = make('linear');
    s.autoscale(100, 100);
    const y = s.priceToY(100);
    expect(Number.isFinite(y)).toBe(true);
    expect(y).toBeCloseTo(200);
  });

  it('pads the range symmetrically', () => {
    const s = new PriceScale(2, 0.1);
    s.setHeight(1000);
    s.autoscale(100, 200);
    expect(s.priceToY(200)).toBeCloseTo(100 * (10 / 120) * 10 + 0, 0);
    expect(s.priceToY(100)).toBeCloseTo(1000 - (10 / 120) * 1000, 0);
  });

  it('generates ticks inside the pane, labelled with Indian formatting', () => {
    const s = make('linear');
    s.autoscale(23000, 25000);
    const ticks = s.ticks();
    expect(ticks.length).toBeGreaterThan(1);
    for (const t of ticks) expect(t.y).toBeGreaterThanOrEqual(0);
    expect(ticks.some((t) => t.label === '24,000.00')).toBe(true);
  });

  it('log ticks land on 1-2-5 values for wide ranges', () => {
    const s = make('log');
    s.autoscale(10, 10_000);
    expect(s.ticks().map((t) => t.price)).toEqual(expect.arrayContaining([10, 100, 1000, 10000]));
  });
});
