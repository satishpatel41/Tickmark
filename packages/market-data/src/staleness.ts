import { isIntraday, timeframeMs, type Timeframe } from '@tickmark/domain';
import {
  NSE_CASH_SESSION,
  sessionCloseMs,
  sessionOpenMs,
  toDateKey,
  type SessionSpec,
  type TradingCalendar,
} from './calendar';

export interface Staleness {
  stale: boolean;
  reason?: string;
}

/** Grace added to the expected bar cadence before flagging live data as stale. */
const GRACE_MS = 60_000;

/**
 * Decide whether the newest bar is acceptably fresh for `now`.
 * - Before the open / after the close / non-trading day: the newest bar must belong to the most
 *   recent completed trading day.
 * - During the session (intraday): the newest bar must be at most two bucket lengths old.
 */
export function evaluateStaleness(args: {
  lastBarT: number | undefined;
  now: number;
  timeframe: Timeframe;
  calendar: TradingCalendar;
  session?: SessionSpec;
}): Staleness {
  const { lastBarT, now, timeframe, calendar } = args;
  const session = args.session ?? NSE_CASH_SESSION;
  if (lastBarT === undefined) return { stale: true, reason: 'no data' };

  const today = toDateKey(now);
  const inSessionNow =
    calendar.isTradingDay(today) &&
    now >= sessionOpenMs(today, session) &&
    now < sessionCloseMs(today, session);
  const startedToday = calendar.isTradingDay(today) && now >= sessionOpenMs(today, session);
  const expectedDay = startedToday ? today : calendar.previousTradingDay(today);
  const lastDay = toDateKey(lastBarT);

  if (lastDay > expectedDay) return { stale: true, reason: `future-dated bar (${lastDay})` };
  if (lastDay < expectedDay) {
    return { stale: true, reason: `latest bar is from ${lastDay}, expected ${expectedDay}` };
  }
  if (inSessionNow && isIntraday(timeframe)) {
    const age = now - lastBarT;
    if (age > 2 * timeframeMs(timeframe) + GRACE_MS) {
      return { stale: true, reason: `latest bar is ${Math.round(age / 60_000)} min old` };
    }
  }
  return { stale: false };
}
