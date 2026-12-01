import type { ScaleMode } from '@tickmark/domain';

export interface PriceTick {
  /** Price value at the tick (for percent mode, the price equal to that percentage). */
  price: number;
  y: number;
  label: string;
}

const indianFormatters = new Map<number, Intl.NumberFormat>();

/** Number formatting with Indian digit grouping (1,00,000.00) and fixed decimals. */
export function formatIndian(value: number, decimals: number): string {
  let f = indianFormatters.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    indianFormatters.set(decimals, f);
  }
  return f.format(value);
}

/** Decimal places implied by a tick size, e.g. 0.05 → 2, 1 → 0. */
export function decimalsForTick(tickSize: number): number {
  if (!(tickSize > 0) || tickSize >= 1) return 0;
  const s = tickSize.toString();
  if (s.includes('e-')) return Math.min(8, Number(s.split('e-')[1]));
  return Math.min(8, (s.split('.')[1] ?? '').length);
}

/** Volume in the Indian convention: K, L (lakh = 1e5), Cr (crore = 1e7). */
export function formatVolumeIndian(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${(v / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(2)} K`;
  return String(Math.round(v));
}

const NICE = [1, 2, 2.5, 5, 10];

export function niceStep(rough: number): number {
  const exp = Math.floor(Math.log10(rough));
  const frac = rough / Math.pow(10, exp);
  const nice = NICE.find((n) => frac <= n) ?? 10;
  return nice * Math.pow(10, exp);
}

export function niceTicks(lo: number, hi: number, maxCount: number): number[] {
  if (!(hi > lo) || maxCount < 2) return [];
  const step = niceStep((hi - lo) / maxCount);
  const out: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi + step * 1e-9; k++) {
    out.push(Number((k * step).toPrecision(12)));
  }
  return out;
}

function logTicks(lo: number, hi: number, maxCount: number): number[] {
  if (hi / lo < 2) return niceTicks(lo, hi, maxCount);
  for (const mults of [[1, 2, 5], [1, 5], [1]]) {
    const out: number[] = [];
    for (let e = Math.floor(Math.log10(lo)); Math.pow(10, e) <= hi; e++) {
      for (const m of mults) {
        const v = m * Math.pow(10, e);
        // Tolerance: exp(log(x)) can land a hair outside the domain at the edges.
        if (v >= lo * (1 - 1e-9) && v <= hi * (1 + 1e-9)) out.push(v);
      }
    }
    if (out.length <= maxCount) return out;
  }
  return [];
}

/**
 * Maps prices to pane-local y pixels. Modes:
 *  - linear
 *  - log     (requires positive prices; falls back to linear otherwise)
 *  - percent (change from `base`, typically the first visible close)
 */
export class PriceScale {
  mode: ScaleMode = 'linear';
  height = 0;
  /** Base price for percent mode. */
  base = 1;
  private effectiveMode: ScaleMode = 'linear';
  private tMin = 0;
  private tMax = 1;
  private min = 0;
  private max = 1;

  constructor(
    private readonly decimals = 2,
    private readonly paddingFraction = 0.08,
  ) {}

  setHeight(h: number): void {
    this.height = Math.max(0, h);
  }

  private forward(p: number): number {
    switch (this.effectiveMode) {
      case 'log':
        return Math.log(p);
      case 'percent':
        return (p / this.base - 1) * 100;
      default:
        return p;
    }
  }

  private inverse(t: number): number {
    switch (this.effectiveMode) {
      case 'log':
        return Math.exp(t);
      case 'percent':
        return this.base * (1 + t / 100);
      default:
        return t;
    }
  }

  /** Fit the scale to the data range `[lo, hi]` with padding. */
  autoscale(lo: number, hi: number, base = lo): void {
    this.base = base > 0 ? base : 1;
    this.effectiveMode = this.mode === 'log' && lo <= 0 ? 'linear' : this.mode;
    if (this.effectiveMode === 'percent' && !(base > 0)) this.effectiveMode = 'linear';
    this.min = lo;
    this.max = hi;
    let a = this.forward(lo);
    let b = this.forward(hi);
    if (b - a < 1e-12) {
      const bump = this.effectiveMode === 'log' ? 0.005 : Math.max(Math.abs(a) * 0.005, 0.5);
      a -= bump;
      b += bump;
    }
    const pad = (b - a) * this.paddingFraction;
    this.tMin = a - pad;
    this.tMax = b + pad;
  }

  priceToY(p: number): number {
    return ((this.tMax - this.forward(p)) / (this.tMax - this.tMin)) * this.height;
  }

  yToPrice(y: number): number {
    return this.inverse(this.tMax - (y / this.height) * (this.tMax - this.tMin));
  }

  format(price: number): string {
    if (this.effectiveMode === 'percent') {
      const pct = this.forward(price);
      return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
    }
    return formatIndian(price, this.decimals);
  }

  ticks(minPixelGap = 44): PriceTick[] {
    if (this.height <= 0) return [];
    const maxCount = Math.max(2, Math.floor(this.height / minPixelGap));
    const topPrice = this.inverse(this.tMax);
    const botPrice = this.inverse(this.tMin);
    let prices: number[];
    if (this.effectiveMode === 'percent') {
      prices = niceTicks(this.tMin, this.tMax, maxCount).map((t) => this.inverse(t));
    } else if (this.effectiveMode === 'log') {
      prices = logTicks(botPrice, topPrice, maxCount);
    } else {
      prices = niceTicks(botPrice, topPrice, maxCount);
    }
    return prices.map((price) => ({ price, y: this.priceToY(price), label: this.format(price) }));
  }

  /** Data domain currently fitted (before padding). */
  domain(): { min: number; max: number } {
    return { min: this.min, max: this.max };
  }
}
