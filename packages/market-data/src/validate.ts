import type { Bar, BarIssue } from '@tickmark/domain';
import {
  NSE_CASH_SESSION,
  sessionCloseMs,
  sessionOpenMs,
  toDateKey,
  type SessionSpec,
  type TradingCalendar,
} from './calendar';

/** Structural check of a single bar. Returns a human-readable reason, or null if valid. */
export function malformedReason(bar: Bar): string | null {
  const { t, o, h, l, c, v } = bar;
  if (![t, o, h, l, c, v].every(Number.isFinite)) return 'non-finite field';
  if (o <= 0 || h <= 0 || l <= 0 || c <= 0) return 'non-positive price';
  if (v < 0) return 'negative volume';
  if (h < Math.max(o, c, l)) return 'high below open/close/low';
  if (l > Math.min(o, c, h)) return 'low above open/close/high';
  return null;
}

export function inSession(t: number, session: SessionSpec = NSE_CASH_SESSION): boolean {
  const key = toDateKey(t);
  return t >= sessionOpenMs(key, session) && t < sessionCloseMs(key, session);
}

export interface ValidateOptions {
  session?: SessionSpec;
  calendar?: TradingCalendar;
  /** Expected spacing between consecutive bars within a session (default 1 minute). */
  stepMs?: number;
}

/**
 * Reports data-quality issues without modifying the data.
 * Gaps are only reported inside a session of the same trading day (overnight is not a gap).
 */
export function validateBars(bars: readonly Bar[], opts: ValidateOptions = {}): BarIssue[] {
  const session = opts.session ?? NSE_CASH_SESSION;
  const stepMs = opts.stepMs ?? 60_000;
  const issues: BarIssue[] = [];
  let prev: Bar | undefined;

  for (const bar of bars) {
    const bad = malformedReason(bar);
    if (bad) {
      issues.push({ kind: 'malformed', t: bar.t, detail: bad });
      continue;
    }
    if (prev) {
      if (bar.t === prev.t) {
        issues.push({ kind: 'duplicate', t: bar.t });
        continue;
      }
      if (bar.t < prev.t) {
        issues.push({ kind: 'out_of_order', t: bar.t });
        continue;
      }
    }
    if (opts.calendar && !opts.calendar.isTradingDay(toDateKey(bar.t))) {
      issues.push({ kind: 'non_trading_day', t: bar.t });
    } else if (!inSession(bar.t, session)) {
      issues.push({ kind: 'outside_session', t: bar.t });
    }
    if (prev && toDateKey(prev.t) === toDateKey(bar.t) && bar.t - prev.t > stepMs) {
      issues.push({ kind: 'gap', t: prev.t + stepMs, gapMs: bar.t - prev.t - stepMs });
    }
    prev = bar;
  }
  return issues;
}
