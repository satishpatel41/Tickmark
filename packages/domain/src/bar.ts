/**
 * Canonical bar. `t` is the bar OPEN time in epoch milliseconds (UTC).
 * Display conversion to Asia/Kolkata happens only at the edges (UI/formatters).
 */
export interface Bar {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  /** Open interest — derivatives only. */
  oi?: number;
}

export type BarIssueKind =
  'malformed' | 'duplicate' | 'out_of_order' | 'outside_session' | 'non_trading_day' | 'gap';

/** A data-quality finding. Issues are surfaced to callers; data is never silently repaired. */
export interface BarIssue {
  kind: BarIssueKind;
  /** Timestamp of the offending bar (or the start of a gap). */
  t: number;
  detail?: string;
  /** For `gap`: missing duration in ms. */
  gapMs?: number;
}

export interface Quote {
  instrumentId: string;
  last: number;
  bid?: number;
  ask?: number;
  bidQty?: number;
  askQty?: number;
  volume?: number;
  oi?: number;
  exchangeTs: number;
  providerTs: number;
}
