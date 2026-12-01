import {
  DEFAULT_CHART_VIEW,
  isIntraday,
  parseChartViewState,
  type Bar,
  type ChartViewState,
  type ScaleMode,
  type SeriesType,
  type Timeframe,
} from '@tickmark/domain';
import { attachInteraction } from './interaction';
import { computeLayout, type Layout } from './render/layout';
import { renderFrame, type CrosshairState } from './render/renderer';
import { lightTheme, type ChartTheme } from './render/theme';
import { PriceScale, decimalsForTick, formatIndian } from './scales/price-scale';
import { TimeScale } from './scales/time-scale';

export interface ChartOptions {
  seriesType: SeriesType;
  scaleMode: ScaleMode;
  showVolume: boolean;
  theme: ChartTheme;
  timeframe: Timeframe;
  tickSize: number;
  /** Fixed UTC offset used for axis labels. Asia/Kolkata = 330. */
  utcOffsetMinutes: number;
  ariaLabel: string;
  interactive: boolean;
}

export interface CrosshairEvent {
  index: number | null;
  bar: Bar | null;
  /** Price under the pointer when it is inside the price pane, otherwise null. */
  price: number | null;
}

interface EventMap {
  crosshair: CrosshairEvent;
  viewchange: ChartViewState;
}

type Handler<K extends keyof EventMap> = (payload: EventMap[K]) => void;

const DEFAULT_OPTIONS: ChartOptions = {
  seriesType: DEFAULT_CHART_VIEW.seriesType,
  scaleMode: DEFAULT_CHART_VIEW.scaleMode,
  showVolume: DEFAULT_CHART_VIEW.showVolume,
  theme: lightTheme,
  timeframe: '1D',
  tickSize: 0.05,
  utcOffsetMinutes: 330,
  ariaLabel: 'Price chart',
  interactive: true,
};

const INITIAL_VISIBLE_BARS = 120;

/**
 * Canvas chart. Owns: data, time/price scales, crosshair, render scheduling and view state.
 * Pointer/keyboard handling lives in `interaction.ts` and only calls the public methods below.
 */
export class Chart {
  readonly timeScale = new TimeScale();
  private opts: ChartOptions;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly detachInteraction: (() => void) | null;
  private readonly listeners: { [K in keyof EventMap]: Set<Handler<K>> } = {
    crosshair: new Set(),
    viewchange: new Set(),
  };
  private mainScale: PriceScale;
  private volumeScale = new PriceScale(0, 0);
  private data: readonly Bar[] = [];
  private layout: Layout;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private crosshair: CrosshairState | null = null;
  private raf = 0;
  private destroyed = false;

  constructor(
    private readonly container: HTMLElement,
    options: Partial<ChartOptions> = {},
  ) {
    this.opts = { ...DEFAULT_OPTIONS, ...options };
    this.mainScale = new PriceScale(decimalsForTick(this.opts.tickSize));
    this.layout = computeLayout(0, 0, this.opts.showVolume);

    this.canvas = container.ownerDocument.createElement('canvas');
    Object.assign(this.canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      display: 'block',
      touchAction: 'none',
      outline: 'none',
    });
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-roledescription', 'interactive chart');
    this.canvas.setAttribute('aria-label', this.opts.ariaLabel);
    this.canvas.dataset.testid = 'chart-canvas';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this.resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.resize());
    this.resizeObserver?.observe(container);
    this.detachInteraction = this.opts.interactive ? attachInteraction(this.canvas, this) : null;
    this.resize();
  }

  // ---- configuration ------------------------------------------------------------------------

  setOptions(patch: Partial<ChartOptions>): void {
    const prev = this.opts;
    this.opts = { ...prev, ...patch };
    if (patch.tickSize !== undefined && patch.tickSize !== prev.tickSize) {
      this.mainScale = new PriceScale(decimalsForTick(patch.tickSize));
    }
    if (patch.ariaLabel !== undefined) this.canvas.setAttribute('aria-label', patch.ariaLabel);
    this.relayout();
    this.invalidate();
    if (patch.seriesType || patch.scaleMode || patch.showVolume !== undefined) this.emitView();
  }

  getOptions(): Readonly<ChartOptions> {
    return this.opts;
  }

  // ---- data ---------------------------------------------------------------------------------

  /** Replace the dataset. `resetView` shows the latest bars (use when the symbol/timeframe changes). */
  setData(bars: readonly Bar[], opts: { resetView?: boolean } = {}): void {
    this.data = bars;
    this.timeScale.setCount(bars.length);
    this.crosshair = null;
    if (opts.resetView) this.timeScale.showLast(INITIAL_VISIBLE_BARS);
    this.updateAria();
    this.invalidate();
    this.emitCrosshair();
    this.emitView();
  }

  getData(): readonly Bar[] {
    return this.data;
  }

  // ---- view state ---------------------------------------------------------------------------

  getViewState(): ChartViewState {
    return {
      version: 1,
      seriesType: this.opts.seriesType,
      scaleMode: this.opts.scaleMode,
      showVolume: this.opts.showVolume,
      barSpacing: this.timeScale.barSpacing,
      rightOffset: this.timeScale.rightOffset,
    };
  }

  /** Apply a persisted view. Returns false (and changes nothing) if the payload is invalid. */
  setViewState(raw: unknown): boolean {
    const view = parseChartViewState(raw);
    if (!view) return false;
    this.opts = {
      ...this.opts,
      seriesType: view.seriesType,
      scaleMode: view.scaleMode,
      showVolume: view.showVolume,
    };
    this.timeScale.setBarSpacing(view.barSpacing);
    this.timeScale.rightOffset = view.rightOffset;
    this.timeScale.setCount(this.data.length);
    this.relayout();
    this.invalidate();
    return true;
  }

  // ---- navigation (called by interaction.ts and the host app) -------------------------------

  get plotWidth(): number {
    return this.layout.plotWidth;
  }

  panBy(dxPx: number): void {
    this.timeScale.scrollBy(dxPx);
    this.viewChanged();
  }

  scrollByBars(bars: number): void {
    this.timeScale.scrollByBars(bars);
    this.viewChanged();
  }

  zoomAt(xPx: number, factor: number): void {
    this.timeScale.zoomAt(xPx, factor);
    this.viewChanged();
  }

  showLast(bars = INITIAL_VISIBLE_BARS): void {
    this.timeScale.showLast(bars);
    this.viewChanged();
  }

  fitContent(): void {
    this.timeScale.fitContent();
    this.viewChanged();
  }

  scrollToStart(): void {
    this.timeScale.scrollToStart();
    this.viewChanged();
  }

  scrollToEnd(): void {
    this.timeScale.scrollToEnd();
    this.viewChanged();
  }

  // ---- crosshair ----------------------------------------------------------------------------

  pointerMove(x: number, y: number): void {
    const bottom = this.layout.height - this.layout.timeAxisHeight;
    if (x < 0 || x > this.layout.plotWidth || y < 0 || y > bottom || this.data.length === 0) {
      this.pointerLeave();
      return;
    }
    this.crosshair = { index: this.timeScale.xToIndex(x), y };
    this.invalidate();
    this.emitCrosshair();
  }

  pointerLeave(): void {
    if (!this.crosshair) return;
    this.crosshair = null;
    this.invalidate();
    this.emitCrosshair();
  }

  /** Keyboard crosshair: step by `delta` bars (starts at the latest bar). */
  moveCrosshairBy(delta: number): void {
    if (this.data.length === 0) return;
    const current = this.crosshair?.index ?? this.data.length - 1;
    const index = Math.min(this.data.length - 1, Math.max(0, current + delta));
    this.setCrosshairIndex(index);
    // Keep the crosshair bar on screen.
    const x = this.timeScale.indexToX(index);
    if (x < 0) this.timeScale.scrollBy(-x + this.timeScale.barSpacing);
    else if (x > this.layout.plotWidth) {
      this.timeScale.scrollBy(this.layout.plotWidth - x - this.timeScale.barSpacing);
    }
    this.viewChanged();
  }

  setCrosshairIndex(index: number | null): void {
    const bar = index === null ? undefined : this.data[index];
    if (index === null || !bar) {
      this.pointerLeave();
      return;
    }
    this.relayoutScales();
    const y = this.layout.main.top + this.mainScale.priceToY(bar.c);
    this.crosshair = { index, y };
    this.invalidate();
    this.emitCrosshair();
  }

  // ---- events -------------------------------------------------------------------------------

  on<K extends keyof EventMap>(event: K, handler: Handler<K>): () => void {
    (this.listeners[event] as Set<Handler<K>>).add(handler);
    return () => (this.listeners[event] as Set<Handler<K>>).delete(handler);
  }

  private emitCrosshair(): void {
    this.relayoutScales(); // scales may not have been fitted yet (render is async)
    const ch = this.crosshair;
    const bar = ch ? (this.data[ch.index] ?? null) : null;
    let price: number | null = null;
    if (ch && bar) {
      const inMain = ch.y < this.layout.main.top + this.layout.main.height;
      if (inMain) price = this.mainScale.yToPrice(ch.y - this.layout.main.top);
    }
    const payload: CrosshairEvent = { index: ch?.index ?? null, bar, price };
    this.listeners.crosshair.forEach((h) => h(payload));
  }

  private emitView(): void {
    const view = this.getViewState();
    this.listeners.viewchange.forEach((h) => h(view));
  }

  private viewChanged(): void {
    this.invalidate();
    this.emitView();
  }

  // ---- rendering ----------------------------------------------------------------------------

  /** Re-measure the container and redraw. Pass explicit sizes when layout is unavailable (tests). */
  resize(width?: number, height?: number): void {
    const rect = this.container.getBoundingClientRect();
    this.width = Math.max(0, Math.floor(width ?? (this.container.clientWidth || rect.width)));
    this.height = Math.max(0, Math.floor(height ?? (this.container.clientHeight || rect.height)));
    this.dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.relayout();
    this.invalidate();
  }

  private relayout(): void {
    this.layout = computeLayout(this.width, this.height, this.opts.showVolume);
    this.timeScale.setWidth(this.layout.plotWidth);
  }

  invalidate(): void {
    if (this.destroyed || this.raf) return;
    if (typeof requestAnimationFrame === 'undefined') return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.renderNow();
    });
  }

  /** Fit the price/volume scales to the visible bars. */
  private relayoutScales(): ReturnType<TimeScale['visibleRange']> {
    const range = this.timeScale.visibleRange();
    this.mainScale.mode = this.opts.scaleMode;
    this.mainScale.setHeight(this.layout.main.height);
    if (!range) return null;

    const useHL = this.opts.seriesType === 'candles' || this.opts.seriesType === 'ohlc';
    let lo = Infinity;
    let hi = -Infinity;
    let maxVol = 0;
    for (let i = range.from; i <= range.to; i++) {
      const b = this.data[i]!;
      lo = Math.min(lo, useHL ? b.l : b.c);
      hi = Math.max(hi, useHL ? b.h : b.c);
      maxVol = Math.max(maxVol, b.v);
    }
    this.mainScale.autoscale(lo, hi, this.data[range.from]!.c);
    if (this.layout.volume) {
      this.volumeScale.setHeight(this.layout.volume.height);
      this.volumeScale.autoscale(0, Math.max(1, maxVol * 1.1), 1);
    }
    return range;
  }

  /** Synchronous draw (tests and export). Normal updates go through `invalidate()`. */
  renderNow(): void {
    if (this.destroyed || !this.ctx || this.width === 0 || this.height === 0) return;
    const range = this.relayoutScales();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    renderFrame(this.ctx, {
      dpr: this.dpr,
      layout: this.layout,
      theme: this.opts.theme,
      seriesType: this.opts.seriesType,
      intraday: isIntraday(this.opts.timeframe),
      utcOffsetMinutes: this.opts.utcOffsetMinutes,
      data: this.data,
      range,
      timeScale: this.timeScale,
      mainScale: this.mainScale,
      volumeScale: this.layout.volume ? this.volumeScale : null,
      crosshair: this.crosshair,
    });
  }

  private updateAria(): void {
    const last = this.data[this.data.length - 1];
    const summary = last
      ? `${this.data.length} bars. Latest close ${formatIndian(last.c, decimalsForTick(this.opts.tickSize))}.`
      : 'No data.';
    this.canvas.setAttribute('aria-description', summary);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.detachInteraction?.();
    this.canvas.remove();
    this.listeners.crosshair.clear();
    this.listeners.viewchange.clear();
  }
}
