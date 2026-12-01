'use client';

import {
  Chart,
  decimalsForTick,
  formatIndian,
  formatVolumeIndian,
  formatCrosshairTime,
} from '@tickmark/chart-engine';
import type { Bar, ChartViewState, Instrument, Timeframe } from '@tickmark/domain';
import { isIntraday } from '@tickmark/domain';
import type { BarsResult } from '@tickmark/market-data';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { readChartTheme } from '@/lib/chart-theme';
import { BAR_COUNT, getProvider } from '@/lib/provider';

export interface ChartController {
  showLatest(): void;
  resetZoom(): void;
}

export interface DataInfo {
  barCount: number;
  lastBarT: number | null;
  synthetic: boolean;
  stale: boolean;
  staleReason?: string;
  issueCount: number;
  source: string;
}

interface Props {
  instrument: Instrument;
  timeframe: Timeframe;
  view: ChartViewState;
  theme: 'light' | 'dark';
  onViewChange: (view: ChartViewState) => void;
  onDataInfo: (info: DataInfo | null) => void;
  controllerRef: MutableRefObject<ChartController | null>;
}

type Status = 'loading' | 'ready' | 'empty' | 'error';

const TF_NAMES: Record<Timeframe, string> = {
  '1m': '1 minute',
  '5m': '5 minute',
  '15m': '15 minute',
  '30m': '30 minute',
  '1h': '1 hour',
  '1D': 'daily',
};

export function ChartPane({
  instrument,
  timeframe,
  view,
  theme,
  onViewChange,
  onDataInfo,
  controllerRef,
}: Props) {
  const [chart, setChart] = useState<Chart | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [hover, setHover] = useState<{ bar: Bar; prevClose: number | null } | null>(null);

  // Latest props for use inside long-lived callbacks.
  const viewRef = useRef(view);
  const onViewChangeRef = useRef(onViewChange);
  useLayoutEffect(() => {
    viewRef.current = view;
    onViewChangeRef.current = onViewChange;
  });
  const firstLoad = useRef(true);
  const emitEnabled = useRef(false);
  const teardown = useRef<(() => void) | null>(null);
  // Initial values for engine construction only; later changes flow through setOptions.
  const initial = useRef({ timeframe, tickSize: instrument.tickSize });

  // 1. Create / destroy the chart engine with the host element (callback ref).
  const hostRef = useCallback(
    (host: HTMLDivElement | null) => {
      teardown.current?.();
      teardown.current = null;
      if (!host) {
        setChart(null);
        return;
      }
      const c = new Chart(host, initial.current);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const offView = c.on('viewchange', (v) => {
        if (!emitEnabled.current) return; // ignore engine start-up noise; never clobber persisted view
        clearTimeout(timer);
        timer = setTimeout(() => onViewChangeRef.current(v), 250);
      });
      const offCross = c.on('crosshair', (e) => {
        const data = c.getData();
        setHover(
          e.bar && e.index !== null
            ? { bar: e.bar, prevClose: data[e.index - 1]?.c ?? null }
            : null,
        );
      });
      controllerRef.current = { showLatest: () => c.scrollToEnd(), resetZoom: () => c.showLast() };
      teardown.current = () => {
        clearTimeout(timer);
        offView();
        offCross();
        controllerRef.current = null;
        emitEnabled.current = false;
        c.destroy();
      };
      setChart(c);
    },
    [controllerRef],
  );

  // 2. Load data whenever the symbol or timeframe changes. Status is derived from the key of the
  //    latest finished request, so a change of key shows "loading" without setting state here.
  const requestKey = `${instrument.id}|${timeframe}|${reloadKey}`;
  const [result, setResult] = useState<{
    key: string;
    status: 'ready' | 'empty' | 'error';
    error?: string;
    info: DataInfo | null;
    announce: string;
  } | null>(null);
  const settled = result?.key === requestKey ? result : null;
  const status: Status = settled?.status ?? 'loading';
  const info = settled?.info ?? null;

  useEffect(() => {
    if (!chart) return;
    let cancelled = false;
    emitEnabled.current = false;
    getProvider()
      .getBars({ instrumentId: instrument.id, timeframe, count: BAR_COUNT[timeframe] ?? 1000 })
      .then((res: BarsResult) => {
        if (cancelled) return;
        chart.setOptions({
          timeframe,
          tickSize: instrument.tickSize,
          ariaLabel: `${instrument.name} ${TF_NAMES[timeframe]} chart`,
        });
        const restore = firstLoad.current;
        firstLoad.current = false;
        chart.setData(res.bars, { resetView: !restore });
        if (restore) chart.setViewState(viewRef.current);
        emitEnabled.current = true;
        const next: DataInfo = {
          barCount: res.bars.length,
          lastBarT: res.bars.at(-1)?.t ?? null,
          synthetic: res.synthetic,
          stale: res.stale,
          ...(res.staleReason ? { staleReason: res.staleReason } : {}),
          issueCount: res.issues.length,
          source: res.source,
        };
        onDataInfo(next);
        setResult({
          key: requestKey,
          status: res.bars.length ? 'ready' : 'empty',
          info: next,
          announce: res.bars.length
            ? `${instrument.name}, ${TF_NAMES[timeframe]} chart loaded, ${res.bars.length} bars.`
            : `No data for ${instrument.name}.`,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onDataInfo(null);
        setResult({
          key: requestKey,
          status: 'error',
          error: err instanceof Error ? err.message : 'Unknown error',
          info: null,
          announce: `Could not load ${instrument.name}.`,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [chart, instrument, timeframe, requestKey, onDataInfo]);

  // 3. Presentation options owned by the workspace state.
  useEffect(() => {
    if (!chart) return;
    const o = chart.getOptions();
    if (
      o.seriesType !== view.seriesType ||
      o.scaleMode !== view.scaleMode ||
      o.showVolume !== view.showVolume
    ) {
      chart.setOptions({
        seriesType: view.seriesType,
        scaleMode: view.scaleMode,
        showVolume: view.showVolume,
      });
    }
  }, [chart, view.seriesType, view.scaleMode, view.showVolume]);

  // 4. Theme (colours are read from the CSS variables of the active theme).
  useEffect(() => {
    if (chart) chart.setOptions({ theme: readChartTheme(document.documentElement, theme) });
  }, [chart, theme]);

  const intraday = isIntraday(timeframe);
  const decimals = decimalsForTick(instrument.tickSize);
  const shown = hover?.bar ?? (status === 'ready' ? (chart?.getData().at(-1) ?? null) : null);
  const prevClose = hover ? hover.prevClose : (chart?.getData().at(-2)?.c ?? null);

  return (
    <section className="chart-pane" aria-label={`${instrument.name} chart`}>
      <div className="legend" data-testid="legend">
        <span className="title">
          {instrument.symbol}{' '}
          <span className="meta">
            · {timeframe} · {instrument.exchange}
          </span>
        </span>
        {shown && (
          <>
            <span className="ohlc">
              <OhlcValue label="O" value={shown.o} decimals={decimals} up={shown.c >= shown.o} />
              <OhlcValue label="H" value={shown.h} decimals={decimals} up={shown.c >= shown.o} />
              <OhlcValue label="L" value={shown.l} decimals={decimals} up={shown.c >= shown.o} />
              <OhlcValue label="C" value={shown.c} decimals={decimals} up={shown.c >= shown.o} />
            </span>
            {prevClose !== null && (
              <span className={shown.c >= prevClose ? 'up' : 'down'}>
                {shown.c >= prevClose ? '+' : ''}
                {formatIndian(shown.c - prevClose, decimals)} (
                {formatIndian((shown.c / prevClose - 1) * 100, 2)}%)
              </span>
            )}
            <span className="meta">Vol {formatVolumeIndian(shown.v)}</span>
            {hover && (
              <span className="meta">{formatCrosshairTime(hover.bar.t, intraday, 330)}</span>
            )}
          </>
        )}
      </div>

      <div className="badges">
        {info?.synthetic && (
          <span className="badge" title="Generated data for development. Not exchange data.">
            Synthetic demo data
          </span>
        )}
        {info?.stale && (
          <span className="badge warn" role="status" title={info.staleReason}>
            Stale data
          </span>
        )}
      </div>

      <div ref={hostRef} className="chart-host" data-testid="chart-host" data-status={status} />

      {status === 'loading' && (
        <div className="overlay" role="status">
          <div className="spinner" aria-hidden />
          <span>Loading {instrument.name}…</span>
        </div>
      )}
      {status === 'error' && (
        <div className="overlay" role="alert">
          <h2>Couldn’t load {instrument.symbol}</h2>
          <span>{settled?.error}</span>
          <button className="btn bordered" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}
      {status === 'empty' && (
        <div className="overlay">
          <h2>No data for {instrument.symbol}</h2>
          <span>This timeframe has no bars for the instrument yet.</span>
        </div>
      )}
      <div className="sr-only" role="status" aria-live="polite">
        {settled?.announce}
      </div>
    </section>
  );
}

function OhlcValue({
  label,
  value,
  decimals,
  up,
}: {
  label: string;
  value: number;
  decimals: number;
  up: boolean;
}) {
  return (
    <span className={up ? 'up' : 'down'}>
      <b>{label}</b>
      {formatIndian(value, decimals)}
    </span>
  );
}
