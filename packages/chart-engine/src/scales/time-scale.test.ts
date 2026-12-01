import { describe, expect, it } from 'vitest';
import { TimeScale } from './time-scale';

const make = (count = 100, width = 800) => {
  const s = new TimeScale();
  s.setWidth(width);
  s.setCount(count);
  return s;
};

describe('TimeScale geometry', () => {
  it('puts the latest bar flush right when rightOffset = 0', () => {
    const s = make();
    s.barSpacing = 10;
    s.rightOffset = 0;
    expect(s.indexToX(99)).toBe(795);
    expect(s.indexToX(98)).toBe(785);
  });

  it('round-trips index → x → index', () => {
    const s = make();
    s.barSpacing = 7;
    s.rightOffset = 3;
    for (const i of [0, 10, 50, 99]) expect(s.xToIndex(s.indexToX(i))).toBe(i);
  });

  it('clamps xToIndex to the data and returns -1 for empty data', () => {
    const s = make();
    expect(s.xToIndex(-5000)).toBe(0);
    expect(s.xToIndex(5000)).toBe(99);
    expect(make(0).xToIndex(10)).toBe(-1);
  });

  it('computes the visible range with overscan, clamped to data', () => {
    const s = make(1000, 800);
    s.barSpacing = 10;
    s.rightOffset = 0;
    expect(s.visibleRange(0)).toEqual({ from: 919, to: 999 });
    expect(s.visibleRange(1)).toEqual({ from: 918, to: 999 });
    expect(make(0).visibleRange()).toBeNull();
  });
});

describe('TimeScale navigation', () => {
  it('pans: dragging right reveals older bars', () => {
    const s = make(500);
    s.barSpacing = 10;
    s.rightOffset = 0;
    s.scrollBy(100);
    expect(s.rightOffset).toBe(-10);
  });

  it('zoom keeps the bar under the cursor stationary', () => {
    const s = make(500);
    s.barSpacing = 8;
    s.rightOffset = 0;
    const x = 300;
    const before = s.xToFloatIndex(x);
    s.zoomAt(x, 1.5);
    expect(s.barSpacing).toBeCloseTo(12);
    expect(s.xToFloatIndex(x)).toBeCloseTo(before, 6);
  });

  it('respects min/max bar spacing', () => {
    const s = make(500);
    s.zoomAt(400, 1e6);
    expect(s.barSpacing).toBe(60);
    s.zoomAt(400, 1e-6);
    expect(s.barSpacing).toBe(1.5);
  });

  it('cannot scroll past the data: keeps minVisibleBars, limits blank space on the right', () => {
    const s = make(100, 800);
    s.barSpacing = 10;
    s.scrollBy(1e9);
    expect(s.rightOffset).toBe(2 - 100);
    s.scrollBy(-1e9);
    expect(s.rightOffset).toBe(40); // half a screen of blank space at most
  });

  it('showLast shows ~n bars with the requested margin', () => {
    const s = make(5000, 800);
    s.showLast(100, 6);
    expect(s.barSpacing).toBeCloseTo(800 / 106);
    expect(s.rightOffset).toBe(6);
  });

  it('scrollToStart and scrollToEnd land on valid offsets', () => {
    const s = make(100, 800);
    s.scrollToStart();
    expect(s.rightOffset).toBe(2 - 100);
    s.scrollToEnd();
    expect(s.rightOffset).toBe(6);
  });

  it('ignores invalid zoom factors and empty data', () => {
    const s = make(0);
    s.zoomAt(10, 2);
    expect(s.barSpacing).toBe(8);
    const t = make(10);
    t.zoomAt(10, -1);
    t.zoomAt(10, NaN);
    expect(t.barSpacing).toBe(8);
  });
});
