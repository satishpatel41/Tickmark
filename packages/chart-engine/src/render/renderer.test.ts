import { describe, expect, it } from 'vitest';
import type { SeriesType } from '@tickmark/domain';
import { createRecordingContext, makeBars } from '../testing/helpers';
import { PriceScale } from '../scales/price-scale';
import { TimeScale } from '../scales/time-scale';
import { computeLayout } from './layout';
import { renderFrame, type RenderFrame } from './renderer';
import { lightTheme } from './theme';

function frame(
  over: Partial<RenderFrame> & { n?: number; seriesType?: SeriesType; volume?: boolean } = {},
) {
  const data = makeBars(over.n ?? 50);
  const layout = computeLayout(800, 500, over.volume ?? true);
  const timeScale = new TimeScale();
  timeScale.setWidth(layout.plotWidth);
  timeScale.setCount(data.length);
  timeScale.barSpacing = 10;
  timeScale.rightOffset = 2;
  const range = timeScale.visibleRange();
  const mainScale = new PriceScale(2);
  mainScale.setHeight(layout.main.height);
  if (data.length)
    mainScale.autoscale(
      Math.min(...data.map((b) => b.l)),
      Math.max(...data.map((b) => b.h)),
      data[0]!.c,
    );
  let volumeScale: PriceScale | null = null;
  if (layout.volume && data.length) {
    volumeScale = new PriceScale(0, 0);
    volumeScale.setHeight(layout.volume.height);
    volumeScale.autoscale(0, Math.max(...data.map((b) => b.v)) * 1.1, 1);
  }
  const f: RenderFrame = {
    dpr: 1,
    layout,
    theme: lightTheme,
    seriesType: over.seriesType ?? 'candles',
    intraday: true,
    utcOffsetMinutes: 330,
    data,
    range,
    timeScale,
    mainScale,
    volumeScale,
    crosshair: null,
    ...over,
  };
  return f;
}

describe('computeLayout', () => {
  it('reserves a volume pane and hides it when the chart is too short', () => {
    expect(computeLayout(800, 500, true).volume).not.toBeNull();
    expect(computeLayout(800, 500, false).volume).toBeNull();
    expect(computeLayout(800, 150, true).volume).toBeNull();
  });
  it('panes tile the plot area exactly', () => {
    const l = computeLayout(800, 500, true);
    expect(l.main.top + l.main.height).toBe(l.volume!.top);
    expect(l.volume!.top + l.volume!.height).toBe(500 - l.timeAxisHeight);
  });
});

describe('renderFrame', () => {
  it('draws one wick and one body per visible candle plus one volume bar per bar', () => {
    const rec = createRecordingContext();
    const f = frame();
    renderFrame(rec.ctx, f);
    const visible = f.range!.to - f.range!.from + 1;
    // candle bodies + volume bars + background + last-price label + axis label backgrounds
    const rects = rec.calls.filter((c) => c.op === 'fillRect');
    expect(rects.length).toBeGreaterThanOrEqual(visible * 2);
    expect(rec.count('save')).toBe(rec.count('restore'));
  });

  it('colours up candles with the up colour and down candles with the down colour', () => {
    const rec = createRecordingContext();
    renderFrame(rec.ctx, frame());
    const fills = rec.calls.filter((c) => c.op === 'set:fillStyle').map((c) => c.args[0]);
    expect(fills).toContain(lightTheme.up);
    expect(fills).toContain(lightTheme.down);
  });

  it('draws price labels in Indian format and time labels in IST', () => {
    const rec = createRecordingContext();
    renderFrame(rec.ctx, frame());
    const texts = rec.texts();
    expect(
      texts.some(
        (s) =>
          /^\d{1,3}(,\d{2})*(,\d{3})?\.\d{2}$/.test(s) ||
          /^\d{1,3},\d{3}\.\d{2}$/.test(s) ||
          /^\d{3,4}\.\d{2}$/.test(s),
      ),
    ).toBe(true);
    expect(texts.some((s) => /^\d{2}:\d{2}$/.test(s) || /^\d{1,2} [A-Z][a-z]{2}$/.test(s))).toBe(
      true,
    );
  });

  it.each<SeriesType>(['candles', 'ohlc', 'line', 'area', 'baseline'])(
    'renders %s without throwing',
    (seriesType) => {
      const rec = createRecordingContext();
      expect(() => renderFrame(rec.ctx, frame({ seriesType }))).not.toThrow();
      expect(rec.count('stroke')).toBeGreaterThan(0);
    },
  );

  it('omits the volume pane when disabled', () => {
    const withVol = createRecordingContext();
    const without = createRecordingContext();
    renderFrame(withVol.ctx, frame({ volume: true }));
    renderFrame(without.ctx, frame({ volume: false }));
    expect(withVol.count('fillRect')).toBeGreaterThan(without.count('fillRect'));
  });

  it('draws the crosshair with price and time labels', () => {
    const rec = createRecordingContext();
    const f = frame();
    renderFrame(rec.ctx, { ...f, crosshair: { index: f.range!.to - 3, y: 120 } });
    expect(
      rec
        .texts()
        .some((s) => /^[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} '\d{2}\s{2}\d{2}:\d{2}$/.test(s)),
    ).toBe(true);
    expect(rec.count('setLineDash')).toBeGreaterThan(0);
  });

  it('draws only the background and axes when there is no data', () => {
    const rec = createRecordingContext();
    renderFrame(rec.ctx, frame({ n: 0, range: null, data: [] }));
    expect(rec.texts()).toEqual([]);
    expect(rec.count('fillRect')).toBe(1);
  });
});
