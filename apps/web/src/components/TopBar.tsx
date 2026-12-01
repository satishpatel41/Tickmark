'use client';

import {
  TIMEFRAMES,
  type ChartViewState,
  type Instrument,
  type SeriesType,
  type ThemePreference,
  type Timeframe,
} from '@tickmark/domain';

const SERIES_LABELS: Record<SeriesType, string> = {
  candles: 'Candles',
  ohlc: 'OHLC bars',
  line: 'Line',
  area: 'Area',
  baseline: 'Baseline',
};

const TF_LABELS: Record<Timeframe, string> = {
  '1m': '1 minute',
  '5m': '5 minutes',
  '15m': '15 minutes',
  '30m': '30 minutes',
  '1h': '1 hour',
  '1D': '1 day',
};

const THEME_NEXT: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};
const THEME_LABEL: Record<ThemePreference, string> = {
  system: 'Auto',
  light: 'Light',
  dark: 'Dark',
};

interface Props {
  instrument: Instrument | null;
  timeframe: Timeframe;
  view: ChartViewState;
  theme: ThemePreference;
  inWatchlist: boolean;
  watchlistOpen: boolean;
  onOpenSearch: () => void;
  onTimeframe: (tf: Timeframe) => void;
  onView: (patch: Partial<Omit<ChartViewState, 'version'>>) => void;
  onTheme: (t: ThemePreference) => void;
  onToggleWatchlist: () => void;
  onToggleInWatchlist: () => void;
  onShowLatest: () => void;
  onResetZoom: () => void;
}

export function TopBar(p: Props) {
  return (
    <header className="topbar" role="toolbar" aria-label="Chart controls">
      <button
        className="btn symbol-btn"
        onClick={p.onOpenSearch}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
      >
        <span>
          {p.instrument?.symbol ?? '…'} <small>{p.instrument?.exchange}</small>
        </span>
        <small className="hide-sm">Search ⌘K</small>
      </button>
      <button
        className="btn"
        aria-pressed={p.inWatchlist}
        onClick={p.onToggleInWatchlist}
        aria-label={p.inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
        title={p.inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
      >
        {p.inWatchlist ? '★' : '☆'}
      </button>
      <span className="sep" aria-hidden />

      <div className="group" role="group" aria-label="Timeframe">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            className="btn"
            aria-pressed={p.timeframe === tf}
            aria-label={TF_LABELS[tf]}
            onClick={() => p.onTimeframe(tf)}
          >
            {tf}
          </button>
        ))}
      </div>
      <span className="sep" aria-hidden />

      <label className="sr-only" htmlFor="series-type">
        Chart type
      </label>
      <select
        id="series-type"
        className="btn bordered"
        value={p.view.seriesType}
        onChange={(e) => p.onView({ seriesType: e.target.value as SeriesType })}
      >
        {(Object.keys(SERIES_LABELS) as SeriesType[]).map((k) => (
          <option key={k} value={k}>
            {SERIES_LABELS[k]}
          </option>
        ))}
      </select>

      <div className="group" role="group" aria-label="Price scale">
        {(['linear', 'log', 'percent'] as const).map((m) => (
          <button
            key={m}
            className="btn"
            aria-pressed={p.view.scaleMode === m}
            aria-label={`${m} scale`}
            onClick={() => p.onView({ scaleMode: m })}
          >
            {m === 'linear' ? 'Lin' : m === 'log' ? 'Log' : '%'}
          </button>
        ))}
      </div>
      <button
        className="btn"
        aria-pressed={p.view.showVolume}
        onClick={() => p.onView({ showVolume: !p.view.showVolume })}
      >
        Volume
      </button>
      <span className="sep" aria-hidden />
      <button className="btn" onClick={p.onShowLatest} title="Scroll to the latest bar (End)">
        Latest
      </button>
      <button className="btn" onClick={p.onResetZoom} title="Reset zoom (double-click chart)">
        Reset
      </button>

      <span className="spacer" />
      <button
        className="btn"
        onClick={() => p.onTheme(THEME_NEXT[p.theme])}
        aria-label={`Theme: ${THEME_LABEL[p.theme]}. Click to change.`}
      >
        ◐ {THEME_LABEL[p.theme]}
      </button>
      <button
        className="btn"
        aria-pressed={p.watchlistOpen}
        onClick={p.onToggleWatchlist}
        aria-label="Toggle watchlist"
      >
        Watchlist
      </button>
    </header>
  );
}
