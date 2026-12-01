import type { Bar, SeriesType } from '@tickmark/domain';
import { formatAxisLabel, formatCrosshairTime } from '../time-format';
import { formatVolumeIndian, type PriceScale } from '../scales/price-scale';
import type { IndexRange, TimeScale } from '../scales/time-scale';
import type { Layout, PaneRect } from './layout';
import type { ChartTheme } from './theme';

export interface CrosshairState {
  index: number;
  /** Pointer y in canvas CSS pixels. */
  y: number;
}

export interface RenderFrame {
  dpr: number;
  layout: Layout;
  theme: ChartTheme;
  seriesType: SeriesType;
  intraday: boolean;
  utcOffsetMinutes: number;
  data: readonly Bar[];
  range: IndexRange | null;
  timeScale: TimeScale;
  mainScale: PriceScale;
  volumeScale: PriceScale | null;
  crosshair: CrosshairState | null;
}

const MIN_LABEL_PX = 76;

/** Round to the device pixel grid so 1px lines render crisply. */
const snap = (v: number, dpr: number) => Math.round(v * dpr) / dpr;

/** Pure function of the frame: draws everything onto `ctx` (already scaled by dpr). */
export function renderFrame(ctx: CanvasRenderingContext2D, f: RenderFrame): void {
  const { layout, theme } = f;
  ctx.save();
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.font = theme.font;
  ctx.textBaseline = 'middle';

  if (f.range && f.data.length > 0) {
    const labels = timeLabels(f);
    drawGrid(ctx, f, labels);
    drawMainSeries(ctx, f);
    drawVolume(ctx, f);
    drawLastPrice(ctx, f);
    drawAxes(ctx, f, labels);
    drawCrosshair(ctx, f);
  } else {
    drawAxes(ctx, f, []);
  }
  ctx.restore();
}

interface TimeLabel {
  index: number;
  x: number;
  text: string;
}

function timeLabels(f: RenderFrame): TimeLabel[] {
  const { range, timeScale, data } = f;
  if (!range) return [];
  const step = Math.max(1, Math.ceil(MIN_LABEL_PX / timeScale.barSpacing));
  const out: TimeLabel[] = [];
  // Stable anchors (multiples of `step`) so labels do not jitter while panning.
  const first = Math.ceil(range.from / step) * step;
  let prevT: number | undefined = first - step >= 0 ? data[first - step]?.t : undefined;
  for (let i = first; i <= range.to; i += step) {
    const bar = data[i];
    if (!bar) continue;
    const x = timeScale.indexToX(i);
    if (x < 0 || x > f.layout.plotWidth) {
      prevT = bar.t;
      continue;
    }
    out.push({ index: i, x, text: formatAxisLabel(bar.t, prevT, f.intraday, f.utcOffsetMinutes) });
    prevT = bar.t;
  }
  return out;
}

function clipPane(ctx: CanvasRenderingContext2D, f: RenderFrame, pane: PaneRect) {
  ctx.beginPath();
  ctx.rect(0, pane.top, f.layout.plotWidth, pane.height);
  ctx.clip();
}

function drawGrid(ctx: CanvasRenderingContext2D, f: RenderFrame, labels: TimeLabel[]) {
  const { layout, theme, dpr } = f;
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const t of f.mainScale.ticks()) {
    const y = snap(layout.main.top + t.y, dpr);
    ctx.moveTo(0, y);
    ctx.lineTo(layout.plotWidth, y);
  }
  const bottom = layout.volume ? layout.volume.top + layout.volume.height : layout.main.height;
  for (const l of labels) {
    const x = snap(l.x, dpr);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, bottom);
  }
  ctx.stroke();
}

function drawMainSeries(ctx: CanvasRenderingContext2D, f: RenderFrame) {
  const { range, data, timeScale, mainScale, theme, layout, dpr } = f;
  if (!range) return;
  ctx.save();
  clipPane(ctx, f, layout.main);
  const top = layout.main.top;
  const y = (p: number) => top + mainScale.priceToY(p);
  const spacing = timeScale.barSpacing;

  switch (f.seriesType) {
    case 'candles': {
      const bodyW = Math.max(1, Math.floor(spacing * 0.7));
      for (let i = range.from; i <= range.to; i++) {
        const b = data[i]!;
        const up = b.c >= b.o;
        const color = up ? theme.up : theme.down;
        const x = snap(timeScale.indexToX(i), dpr);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, snap(y(b.h), dpr));
        ctx.lineTo(x, snap(y(b.l), dpr));
        ctx.stroke();
        const yo = y(b.o);
        const yc = y(b.c);
        const bodyTop = snap(Math.min(yo, yc), dpr);
        const bodyH = Math.max(1 / dpr, snap(Math.abs(yo - yc), dpr));
        ctx.fillRect(snap(x - bodyW / 2, dpr), bodyTop, bodyW, bodyH);
      }
      break;
    }
    case 'ohlc': {
      const tick = Math.max(2, Math.floor(spacing * 0.35));
      ctx.lineWidth = 1;
      for (let i = range.from; i <= range.to; i++) {
        const b = data[i]!;
        ctx.strokeStyle = b.c >= b.o ? theme.up : theme.down;
        const x = snap(timeScale.indexToX(i), dpr);
        ctx.beginPath();
        ctx.moveTo(x, y(b.h));
        ctx.lineTo(x, y(b.l));
        ctx.moveTo(x - tick, y(b.o));
        ctx.lineTo(x, y(b.o));
        ctx.moveTo(x, y(b.c));
        ctx.lineTo(x + tick, y(b.c));
        ctx.stroke();
      }
      break;
    }
    case 'line':
    case 'area':
    case 'baseline': {
      const path = new Path2DLike(ctx);
      const pts: Array<[number, number]> = [];
      for (let i = range.from; i <= range.to; i++) {
        pts.push([timeScale.indexToX(i), y(data[i]!.c)]);
      }
      if (pts.length === 0) break;
      if (f.seriesType === 'area') {
        const grad = ctx.createLinearGradient(0, top, 0, top + layout.main.height);
        grad.addColorStop(0, withAlpha(theme.line, 0.28));
        grad.addColorStop(1, withAlpha(theme.line, 0.02));
        path.fillTo(pts, top + layout.main.height, grad);
      } else if (f.seriesType === 'baseline') {
        const baseY = y(mainScale.base);
        path.fillBaseline(pts, baseY, withAlpha(theme.up, 0.2), withAlpha(theme.down, 0.2), layout);
        ctx.strokeStyle = theme.textMuted;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, snap(baseY, dpr));
        ctx.lineTo(layout.plotWidth, snap(baseY, dpr));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/** Tiny helper for filled polylines; kept separate so the draw switch stays readable. */
class Path2DLike {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  fillTo(pts: Array<[number, number]>, bottomY: number, style: string | CanvasGradient) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], bottomY);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(pts[pts.length - 1]![0], bottomY);
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  }

  fillBaseline(
    pts: Array<[number, number]>,
    baseY: number,
    upStyle: string,
    downStyle: string,
    layout: Layout,
  ) {
    const { ctx } = this;
    const draw = (clipTop: number, clipH: number, style: string) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, clipTop, layout.plotWidth, clipH);
      ctx.clip();
      this.fillTo(pts, baseY, style);
      ctx.restore();
    };
    draw(layout.main.top, Math.max(0, baseY - layout.main.top), upStyle);
    draw(baseY, Math.max(0, layout.main.top + layout.main.height - baseY), downStyle);
  }
}

function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function drawVolume(ctx: CanvasRenderingContext2D, f: RenderFrame) {
  const { layout, volumeScale, range, data, timeScale, theme, dpr } = f;
  if (!layout.volume || !volumeScale || !range) return;
  ctx.save();
  clipPane(ctx, f, layout.volume);
  const barW = Math.max(1, Math.floor(timeScale.barSpacing * 0.7));
  const baseY = layout.volume.top + layout.volume.height;
  for (let i = range.from; i <= range.to; i++) {
    const b = data[i]!;
    const y = layout.volume.top + volumeScale.priceToY(b.v);
    ctx.fillStyle = withAlpha(b.c >= b.o ? theme.up : theme.down, 0.55);
    const x = snap(timeScale.indexToX(i) - barW / 2, dpr);
    ctx.fillRect(x, y, barW, Math.max(0, baseY - y));
  }
  ctx.restore();
}

function drawLastPrice(ctx: CanvasRenderingContext2D, f: RenderFrame) {
  const last = f.data[f.data.length - 1];
  if (!last) return;
  const y = f.layout.main.top + f.mainScale.priceToY(last.c);
  if (y < 0 || y > f.layout.main.top + f.layout.main.height) return;
  const color = last.c >= last.o ? f.theme.up : f.theme.down;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(0, snap(y, f.dpr));
  ctx.lineTo(f.layout.plotWidth, snap(y, f.dpr));
  ctx.stroke();
  ctx.restore();
  axisLabel(ctx, f, y, f.mainScale.format(last.c), color, '#ffffff');
}

function axisLabel(
  ctx: CanvasRenderingContext2D,
  f: RenderFrame,
  y: number,
  text: string,
  bg: string,
  fg: string,
) {
  const h = 18;
  ctx.fillStyle = bg;
  ctx.fillRect(f.layout.plotWidth, y - h / 2, f.layout.axisWidth, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.fillText(text, f.layout.plotWidth + 8, y);
}

function drawAxes(ctx: CanvasRenderingContext2D, f: RenderFrame, labels: TimeLabel[]) {
  const { layout, theme, dpr } = f;
  const bottom = layout.height - layout.timeAxisHeight;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(snap(layout.plotWidth, dpr), 0);
  ctx.lineTo(snap(layout.plotWidth, dpr), bottom);
  ctx.moveTo(0, snap(bottom, dpr));
  ctx.lineTo(layout.width, snap(bottom, dpr));
  if (layout.volume) {
    ctx.moveTo(0, snap(layout.volume.top, dpr));
    ctx.lineTo(layout.plotWidth, snap(layout.volume.top, dpr));
  }
  ctx.stroke();

  if (!f.range) return; // no data: frame lines only, never fabricated price labels
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'left';
  for (const t of f.mainScale.ticks()) {
    ctx.fillText(t.label, layout.plotWidth + 8, layout.main.top + t.y);
  }
  if (layout.volume && f.volumeScale) {
    for (const t of f.volumeScale.ticks(36)) {
      if (t.price <= 0) continue;
      ctx.fillText(formatVolumeIndian(t.price), layout.plotWidth + 8, layout.volume.top + t.y);
    }
  }
  ctx.textAlign = 'center';
  for (const l of labels) ctx.fillText(l.text, l.x, bottom + layout.timeAxisHeight / 2);
}

function drawCrosshair(ctx: CanvasRenderingContext2D, f: RenderFrame) {
  const ch = f.crosshair;
  const { layout, theme, dpr } = f;
  const bar = ch ? f.data[ch.index] : undefined;
  if (!ch || !bar) return;
  const x = f.timeScale.indexToX(ch.index);
  if (x < 0 || x > layout.plotWidth) return;
  const bottom = layout.height - layout.timeAxisHeight;
  const y = Math.min(Math.max(ch.y, 0), bottom);

  ctx.save();
  ctx.strokeStyle = theme.crosshair;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(snap(x, dpr), 0);
  ctx.lineTo(snap(x, dpr), bottom);
  ctx.moveTo(0, snap(y, dpr));
  ctx.lineTo(layout.plotWidth, snap(y, dpr));
  ctx.stroke();
  ctx.restore();

  // Price (or volume) label on the axis for the pane under the pointer.
  const inVolume = layout.volume && y >= layout.volume.top;
  if (inVolume && layout.volume && f.volumeScale) {
    const v = f.volumeScale.yToPrice(y - layout.volume.top);
    axisLabel(
      ctx,
      f,
      y,
      formatVolumeIndian(Math.max(0, v)),
      theme.labelBackground,
      theme.labelText,
    );
  } else {
    const price = f.mainScale.yToPrice(y - layout.main.top);
    axisLabel(ctx, f, y, f.mainScale.format(price), theme.labelBackground, theme.labelText);
  }

  // Time label on the time axis.
  const text = formatCrosshairTime(bar.t, f.intraday, f.utcOffsetMinutes);
  const w = ctx.measureText(text).width + 16;
  const lx = Math.min(Math.max(x - w / 2, 0), layout.width - w);
  ctx.fillStyle = theme.labelBackground;
  ctx.fillRect(lx, bottom + 4, w, layout.timeAxisHeight - 8);
  ctx.fillStyle = theme.labelText;
  ctx.textAlign = 'center';
  ctx.fillText(text, lx + w / 2, bottom + layout.timeAxisHeight / 2);
}
