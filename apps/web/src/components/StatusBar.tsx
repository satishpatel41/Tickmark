'use client';

import { formatCrosshairTime } from '@tickmark/chart-engine';
import type { Timeframe } from '@tickmark/domain';
import { isIntraday } from '@tickmark/domain';
import { createCalendar, sessionStatus } from '@tickmark/market-data';
import { useEffect, useState } from 'react';
import type { DataInfo } from './ChartPane';

const calendar = createCalendar();

const REASONS = {
  weekend: 'weekend',
  holiday: 'holiday',
  before_open: 'before open',
  after_close: 'after close',
} as const;

const clock = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function StatusBar({ info, timeframe }: { info: DataInfo | null; timeframe: Timeframe }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const session = now === null ? null : sessionStatus(now, calendar);
  return (
    <footer className="statusbar" aria-label="Status">
      {info ? (
        <>
          <span>
            {info.synthetic ? 'Synthetic demo data' : `Source: ${info.source}`} ·{' '}
            {info.barCount.toLocaleString('en-IN')} bars
          </span>
          {info.lastBarT !== null && (
            <span>
              Last bar {formatCrosshairTime(info.lastBarT, isIntraday(timeframe), 330)} IST
            </span>
          )}
          {info.stale && <span className="down">Stale: {info.staleReason}</span>}
          {info.issueCount > 0 && <span className="down">{info.issueCount} data issues</span>}
        </>
      ) : (
        <span>No data loaded</span>
      )}
      <span className="spacer" />
      {session && (
        <span data-testid="session-status">
          <span className={`dot ${session.state === 'open' ? 'open' : ''}`} aria-hidden />
          NSE {session.state === 'open' ? 'open' : `closed (${REASONS[session.reason]})`}
        </span>
      )}
      {now !== null && <span>{clock.format(now)} IST</span>}
    </footer>
  );
}
