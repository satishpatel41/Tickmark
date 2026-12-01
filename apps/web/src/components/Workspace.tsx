'use client';

import type { ChartViewState, Instrument } from '@tickmark/domain';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { getProvider } from '@/lib/provider';
import { activeChart, initialWorkspace, workspaceReducer } from '@/lib/workspace-reducer';
import { loadWorkspace, safeLocalStorage, saveWorkspace } from '@/lib/workspace-storage';
import { ChartPane, type ChartController, type DataInfo } from './ChartPane';
import { CommandPalette } from './CommandPalette';
import { LeftToolbar } from './LeftToolbar';
import { StatusBar } from './StatusBar';
import { TopBar } from './TopBar';
import { Watchlist } from './Watchlist';

const DEFAULT_INSTRUMENT = 'NSE:INDEX:NIFTY50';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function useSystemDark(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(DARK_QUERY);
      mq.addEventListener('change', notify);
      return () => mq.removeEventListener('change', notify);
    },
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
}

export function Workspace() {
  const [state, dispatch] = useReducer(workspaceReducer, undefined, initialWorkspace);
  const [hydrated, markHydrated] = useReducer(() => true, false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [instruments, setInstruments] = useState<Map<string, Instrument>>(new Map());
  const [dataInfo, setDataInfo] = useState<DataInfo | null>(null);
  const controllerRef = useRef<ChartController | null>(null);
  const searchButtonFocus = useRef<HTMLElement | null>(null);

  const chart = activeChart(state);
  const systemDark = useSystemDark();
  const resolvedTheme = state.theme === 'system' ? (systemDark ? 'dark' : 'light') : state.theme;

  // Hydrate persisted workspace after mount (SSR renders the default).
  useEffect(() => {
    const loaded = loadWorkspace(safeLocalStorage());
    // On narrow screens the watchlist is an overlay: start closed so the chart is visible.
    if (window.matchMedia('(max-width: 900px)').matches) loaded.watchlistOpen = false;
    dispatch({ type: 'hydrate', state: loaded });
    markHydrated();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => saveWorkspace(safeLocalStorage(), state), 300);
    return () => clearTimeout(id);
  }, [state, hydrated]);

  // Layout effect so the theme attribute is set before child effects read CSS variables.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    let cancelled = false;
    getProvider()
      .listInstruments()
      .then((list) => !cancelled && setInstruments(new Map(list.map((i) => [i.id, i]))));
    return () => {
      cancelled = true;
    };
  }, []);

  // Recover from a persisted instrument that no longer exists.
  const instrument = instruments.get(chart.instrumentId) ?? null;
  useEffect(() => {
    if (instruments.size > 0 && !instruments.has(chart.instrumentId)) {
      dispatch({ type: 'setInstrument', instrumentId: DEFAULT_INSTRUMENT });
    }
  }, [instruments, chart.instrumentId]);

  const openPalette = useCallback(() => {
    searchButtonFocus.current = document.activeElement as HTMLElement | null;
    setPaletteOpen(true);
  }, []);
  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    searchButtonFocus.current?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest(
        'input, textarea, select, [contenteditable]',
      );
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPalette]);

  const onViewChange = useCallback(
    (view: ChartViewState) => dispatch({ type: 'patchView', patch: view }),
    [],
  );

  const ids = useMemo(() => state.watchlist, [state.watchlist]);

  return (
    <div className="app">
      <TopBar
        instrument={instrument}
        timeframe={chart.timeframe}
        view={chart.view}
        theme={state.theme}
        inWatchlist={state.watchlist.includes(chart.instrumentId)}
        watchlistOpen={state.watchlistOpen}
        onOpenSearch={openPalette}
        onTimeframe={(timeframe) => dispatch({ type: 'setTimeframe', timeframe })}
        onView={(patch) => dispatch({ type: 'patchView', patch })}
        onTheme={(theme) => dispatch({ type: 'setTheme', theme })}
        onToggleWatchlist={() => dispatch({ type: 'toggleWatchlist' })}
        onToggleInWatchlist={() =>
          dispatch({
            type: state.watchlist.includes(chart.instrumentId) ? 'watchlistRemove' : 'watchlistAdd',
            instrumentId: chart.instrumentId,
          })
        }
        onShowLatest={() => controllerRef.current?.showLatest()}
        onResetZoom={() => controllerRef.current?.resetZoom()}
      />

      <div className="main">
        <LeftToolbar />
        {hydrated && instrument ? (
          <ChartPane
            instrument={instrument}
            timeframe={chart.timeframe}
            view={chart.view}
            theme={resolvedTheme}
            onViewChange={onViewChange}
            onDataInfo={setDataInfo}
            controllerRef={controllerRef}
          />
        ) : (
          <section className="chart-pane" aria-busy="true" aria-label="Chart">
            <div className="overlay" role="status">
              <div className="spinner" aria-hidden />
              <span>Preparing workspace…</span>
            </div>
          </section>
        )}
        {state.watchlistOpen && (
          <Watchlist
            ids={ids}
            instruments={instruments}
            activeId={chart.instrumentId}
            onSelect={(instrumentId) => dispatch({ type: 'setInstrument', instrumentId })}
            onRemove={(instrumentId) => dispatch({ type: 'watchlistRemove', instrumentId })}
            onClose={() => dispatch({ type: 'toggleWatchlist' })}
          />
        )}
      </div>

      <StatusBar info={dataInfo} timeframe={chart.timeframe} />

      {paletteOpen && (
        <CommandPalette
          onClose={closePalette}
          onSelect={(i) => {
            dispatch({ type: 'setInstrument', instrumentId: i.id });
            closePalette();
          }}
        />
      )}
    </div>
  );
}
