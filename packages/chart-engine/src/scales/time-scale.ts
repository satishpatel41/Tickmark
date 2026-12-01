export interface TimeScaleOptions {
  minBarSpacing: number;
  maxBarSpacing: number;
  /** Minimum number of bars that must stay visible when scrolled into history. */
  minVisibleBars: number;
}

export interface IndexRange {
  from: number;
  to: number;
}

const DEFAULTS: TimeScaleOptions = { minBarSpacing: 1.5, maxBarSpacing: 60, minVisibleBars: 2 };

/**
 * Index-based (category) time axis: bar i sits at a fixed pixel pitch (`barSpacing`), so
 * overnight, weekend and holiday gaps never create empty space. Timestamps are looked up
 * by index when labelling.
 *
 * Geometry: bar centre x(i) = width - (count - 1 - i + rightOffset + 0.5) * barSpacing
 *   rightOffset = 0  → latest bar flush with the right edge.
 *   rightOffset > 0  → blank bars to the right; < 0 → scrolled back into history.
 */
export class TimeScale {
  width = 0;
  count = 0;
  barSpacing = 8;
  rightOffset = 6;
  private readonly opts: TimeScaleOptions;

  constructor(opts: Partial<TimeScaleOptions> = {}) {
    this.opts = { ...DEFAULTS, ...opts };
  }

  setWidth(width: number): void {
    this.width = Math.max(0, width);
    this.clamp();
  }

  setCount(count: number): void {
    this.count = Math.max(0, count);
    this.clamp();
  }

  indexToX(i: number): number {
    return this.width - (this.count - 1 - i + this.rightOffset + 0.5) * this.barSpacing;
  }

  xToFloatIndex(x: number): number {
    return this.count - 1 + this.rightOffset + 0.5 - (this.width - x) / this.barSpacing;
  }

  /** Nearest bar index to `x`, clamped to the data. Returns -1 when there is no data. */
  xToIndex(x: number): number {
    if (this.count === 0) return -1;
    const i = Math.round(this.xToFloatIndex(x));
    return Math.min(this.count - 1, Math.max(0, i));
  }

  /** Inclusive range of bar indices (with a small overscan) that intersect the viewport. */
  visibleRange(overscan = 1): IndexRange | null {
    if (this.count === 0 || this.width === 0) return null;
    const from = Math.max(0, Math.floor(this.xToFloatIndex(0)) - overscan);
    const to = Math.min(this.count - 1, Math.ceil(this.xToFloatIndex(this.width)) + overscan);
    return from > to ? null : { from, to };
  }

  /** Drag by `dx` pixels (positive = content moves right, revealing older bars). */
  scrollBy(dxPx: number): void {
    this.rightOffset -= dxPx / this.barSpacing;
    this.clamp();
  }

  scrollByBars(bars: number): void {
    this.rightOffset -= bars;
    this.clamp();
  }

  setBarSpacing(spacing: number): void {
    this.barSpacing = Math.min(this.opts.maxBarSpacing, Math.max(this.opts.minBarSpacing, spacing));
    this.clamp();
  }

  /** Zoom keeping the bar under pixel `x` stationary. `factor` > 1 zooms in. */
  zoomAt(x: number, factor: number): void {
    if (this.count === 0 || this.width === 0 || !(factor > 0)) return;
    const anchor = this.xToFloatIndex(x);
    this.barSpacing = Math.min(
      this.opts.maxBarSpacing,
      Math.max(this.opts.minBarSpacing, this.barSpacing * factor),
    );
    this.rightOffset = anchor - (this.count - 1) - 0.5 + (this.width - x) / this.barSpacing;
    this.clamp();
  }

  /** Show roughly the last `bars` bars with `margin` blank bars on the right. */
  showLast(bars: number, margin = 6): void {
    if (this.width === 0) return;
    this.rightOffset = margin;
    this.setBarSpacing(this.width / (Math.max(1, bars) + margin));
    this.rightOffset = margin;
    this.clamp();
  }

  fitContent(margin = 2): void {
    this.showLast(this.count, margin);
  }

  scrollToStart(): void {
    this.rightOffset = -Infinity;
    this.clamp();
  }

  scrollToEnd(margin = 6): void {
    this.rightOffset = margin;
    this.clamp();
  }

  private clamp(): void {
    const minOffset = this.opts.minVisibleBars - this.count;
    const maxOffset = Math.max(2, Math.floor((this.width / this.barSpacing) * 0.5));
    this.rightOffset = Math.min(maxOffset, Math.max(Math.min(minOffset, 0), this.rightOffset));
  }
}
