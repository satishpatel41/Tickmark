/** Timeframes supported in Milestone 1. Weekly/monthly arrive with session-aware calendars (M3). */
export const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '1D'] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];
export type IntradayTimeframe = Exclude<Timeframe, '1D'>;

const INTRADAY_MINUTES: Record<IntradayTimeframe, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '1h': 60,
};

export function isIntraday(tf: Timeframe): tf is IntradayTimeframe {
  return tf !== '1D';
}

/** Bucket length in ms. For '1D' this is nominal (24h); daily bucketing is calendar based. */
export function timeframeMs(tf: Timeframe): number {
  return isIntraday(tf) ? INTRADAY_MINUTES[tf] * 60_000 : 24 * 60 * 60_000;
}

export function isTimeframe(value: unknown): value is Timeframe {
  return typeof value === 'string' && (TIMEFRAMES as readonly string[]).includes(value);
}
