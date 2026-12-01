import { isIntraday, timeframeMs, type Bar, type BarIssue, type Timeframe } from '@tickmark/domain';
import { NSE_CASH_SESSION, sessionOpenMs, toDateKey, type SessionSpec } from './calendar';
import { inSession, malformedReason } from './validate';

export interface AggregateResult {
  bars: Bar[];
  /** Bars that were excluded, with the reason. Excluding is reported, never silent. */
  issues: BarIssue[];
}

/**
 * Start of the bucket containing `t`.
 * Intraday buckets are anchored to the session open (09:15 IST), so 1h buckets are
 * 09:15, 10:15, … 15:15 (the last one is a 15-minute partial). Daily bars are stamped
 * at the session open.
 */
export function bucketStart(t: number, tf: Timeframe, session: SessionSpec = NSE_CASH_SESSION) {
  const open = sessionOpenMs(toDateKey(t), session);
  if (!isIntraday(tf)) return open;
  const step = timeframeMs(tf);
  return open + Math.floor((t - open) / step) * step;
}

/**
 * Aggregate 1-minute bars into `tf`. Input must be ascending by time. Bars that are malformed,
 * duplicated, out of order or outside the session are skipped and reported. Missing minutes are
 * never filled: a bucket simply aggregates the bars that exist.
 */
export function aggregateBars(
  bars: readonly Bar[],
  tf: Timeframe,
  session: SessionSpec = NSE_CASH_SESSION,
): AggregateResult {
  const out: Bar[] = [];
  const issues: BarIssue[] = [];
  let lastT = -Infinity;
  let current: Bar | undefined;
  let currentStart = NaN;

  for (const bar of bars) {
    const bad = malformedReason(bar);
    if (bad) {
      issues.push({ kind: 'malformed', t: bar.t, detail: bad });
      continue;
    }
    if (bar.t === lastT) {
      issues.push({ kind: 'duplicate', t: bar.t });
      continue;
    }
    if (bar.t < lastT) {
      issues.push({ kind: 'out_of_order', t: bar.t });
      continue;
    }
    if (!inSession(bar.t, session)) {
      issues.push({ kind: 'outside_session', t: bar.t });
      continue;
    }
    lastT = bar.t;

    const start = bucketStart(bar.t, tf, session);
    if (current && start === currentStart) {
      current.h = Math.max(current.h, bar.h);
      current.l = Math.min(current.l, bar.l);
      current.c = bar.c;
      current.v += bar.v;
      if (bar.oi !== undefined) current.oi = bar.oi;
    } else {
      current = { t: start, o: bar.o, h: bar.h, l: bar.l, c: bar.c, v: bar.v };
      if (bar.oi !== undefined) current.oi = bar.oi;
      currentStart = start;
      out.push(current);
    }
  }
  return { bars: out, issues };
}
