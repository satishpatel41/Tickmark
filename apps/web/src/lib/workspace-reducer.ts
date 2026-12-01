import {
  createDefaultWorkspace,
  type ChartViewState,
  type ThemePreference,
  type Timeframe,
  type WorkspaceState,
} from '@tickmark/domain';

export type WorkspaceAction =
  | { type: 'hydrate'; state: WorkspaceState }
  | { type: 'setInstrument'; instrumentId: string }
  | { type: 'setTimeframe'; timeframe: Timeframe }
  | { type: 'patchView'; patch: Partial<Omit<ChartViewState, 'version'>> }
  | { type: 'setTheme'; theme: ThemePreference }
  | { type: 'toggleWatchlist' }
  | { type: 'watchlistAdd'; instrumentId: string }
  | { type: 'watchlistRemove'; instrumentId: string };

/** M1 has a single chart; the active chart is always charts[0]. */
function updateActiveChart(
  state: WorkspaceState,
  patch: (chart: WorkspaceState['charts'][number]) => WorkspaceState['charts'][number],
): WorkspaceState {
  return {
    ...state,
    charts: state.charts.map((c) => (c.id === state.activeChartId ? patch(c) : c)),
  };
}

export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'setInstrument':
      return updateActiveChart(state, (c) => ({ ...c, instrumentId: action.instrumentId }));
    case 'setTimeframe':
      return updateActiveChart(state, (c) => ({ ...c, timeframe: action.timeframe }));
    case 'patchView':
      return updateActiveChart(state, (c) => ({ ...c, view: { ...c.view, ...action.patch } }));
    case 'setTheme':
      return { ...state, theme: action.theme };
    case 'toggleWatchlist':
      return { ...state, watchlistOpen: !state.watchlistOpen };
    case 'watchlistAdd':
      return state.watchlist.includes(action.instrumentId)
        ? state
        : { ...state, watchlist: [...state.watchlist, action.instrumentId] };
    case 'watchlistRemove':
      return { ...state, watchlist: state.watchlist.filter((id) => id !== action.instrumentId) };
    default:
      return state;
  }
}

export const initialWorkspace = createDefaultWorkspace;

export function activeChart(state: WorkspaceState) {
  return state.charts.find((c) => c.id === state.activeChartId) ?? state.charts[0]!;
}
