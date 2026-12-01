import { z } from 'zod';
import { TIMEFRAMES } from './timeframe';

/**
 * Persisted state schemas. Every persisted shape carries a literal `version`.
 * To change a shape: add a new schema version + a pure migration, keep old parsers (ADR-0007).
 */

export const SeriesTypeSchema = z.enum(['candles', 'ohlc', 'line', 'area', 'baseline']);
export type SeriesType = z.infer<typeof SeriesTypeSchema>;

export const ScaleModeSchema = z.enum(['linear', 'log', 'percent']);
export type ScaleMode = z.infer<typeof ScaleModeSchema>;

export const TimeframeSchema = z.enum(TIMEFRAMES);

/** Viewport + presentation state owned by the chart engine. */
export const ChartViewStateSchema = z.object({
  version: z.literal(1),
  seriesType: SeriesTypeSchema,
  scaleMode: ScaleModeSchema,
  showVolume: z.boolean(),
  barSpacing: z.number().min(0.5).max(200),
  /** Blank bars to the right of the latest bar (negative = scrolled into history). */
  rightOffset: z.number().min(-10_000_000).max(10_000_000),
});
export type ChartViewState = z.infer<typeof ChartViewStateSchema>;

export const ChartPanelSchema = z.object({
  id: z.string().min(1),
  instrumentId: z.string().min(1),
  timeframe: TimeframeSchema,
  view: ChartViewStateSchema,
});
export type ChartPanel = z.infer<typeof ChartPanelSchema>;

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark']);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const WorkspaceStateSchema = z.object({
  version: z.literal(1),
  theme: ThemePreferenceSchema,
  watchlist: z.array(z.string().min(1)).max(500),
  watchlistOpen: z.boolean(),
  /** M1 supports a single chart. The grid layouts (2h/2v/4) arrive in M4 as workspace v2. */
  charts: z.array(ChartPanelSchema).min(1).max(1),
  activeChartId: z.string().min(1),
});
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;

export const DEFAULT_CHART_VIEW: ChartViewState = {
  version: 1,
  seriesType: 'candles',
  scaleMode: 'linear',
  showVolume: true,
  barSpacing: 8,
  rightOffset: 6,
};

export const DEFAULT_WATCHLIST = [
  'NSE:INDEX:NIFTY50',
  'NSE:INDEX:BANKNIFTY',
  'NSE:EQ:RELIANCE',
  'NSE:EQ:TCS',
  'NSE:EQ:HDFCBANK',
  'NSE:EQ:INFY',
];

export function createDefaultWorkspace(): WorkspaceState {
  return {
    version: 1,
    theme: 'system',
    watchlist: [...DEFAULT_WATCHLIST],
    watchlistOpen: true,
    charts: [
      {
        id: 'chart-1',
        instrumentId: 'NSE:INDEX:NIFTY50',
        timeframe: '15m',
        view: { ...DEFAULT_CHART_VIEW },
      },
    ],
    activeChartId: 'chart-1',
  };
}

/**
 * Parse untrusted persisted data into the current workspace shape.
 * Returns a fresh default workspace (never throws) when the payload is unusable.
 */
export function parseWorkspaceState(raw: unknown): WorkspaceState {
  const result = WorkspaceStateSchema.safeParse(raw);
  return result.success ? result.data : createDefaultWorkspace();
}

export function parseChartViewState(raw: unknown): ChartViewState | null {
  const result = ChartViewStateSchema.safeParse(raw);
  return result.success ? result.data : null;
}
