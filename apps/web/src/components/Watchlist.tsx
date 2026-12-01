'use client';

import { formatIndian } from '@tickmark/chart-engine';
import type { Instrument } from '@tickmark/domain';
import { useEffect, useState } from 'react';
import { getProvider } from '@/lib/provider';

interface Quote {
  last: number;
  changePct: number | null;
}

interface Props {
  ids: string[];
  instruments: Map<string, Instrument>;
  activeId: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Quotes derive from the last two daily bars until the streaming quote service exists (M3). */
function useDailyQuotes(ids: string[]) {
  const [quotes, setQuotes] = useState<Map<string, Quote | 'error'>>(new Map());
  const key = ids.join('|');
  useEffect(() => {
    let cancelled = false;
    const queue = key ? key.split('|') : [];
    const next = async () => {
      const id = queue.shift();
      if (!id || cancelled) return;
      try {
        const res = await getProvider().getBars({ instrumentId: id, timeframe: '1D', count: 2 });
        const last = res.bars.at(-1);
        const prev = res.bars.at(-2);
        if (!cancelled && last) {
          setQuotes((m) =>
            new Map(m).set(id, {
              last: last.c,
              changePct: prev ? (last.c / prev.c - 1) * 100 : null,
            }),
          );
        }
      } catch {
        if (!cancelled) setQuotes((m) => new Map(m).set(id, 'error'));
      }
      setTimeout(next, 0); // yield between symbols so the UI stays responsive
    };
    void next();
    return () => {
      cancelled = true;
    };
  }, [key]);
  return quotes;
}

export function Watchlist({ ids, instruments, activeId, onSelect, onRemove, onClose }: Props) {
  const quotes = useDailyQuotes(ids);
  return (
    <aside className="side" aria-label="Watchlist">
      <header>
        <span>Watchlist</span>
        <button className="btn" onClick={onClose} aria-label="Close watchlist">
          ✕
        </button>
      </header>
      {ids.length === 0 ? (
        <p className="empty">Your watchlist is empty. Open a symbol and press ☆ to add it.</p>
      ) : (
        <ul className="wl">
          {ids.map((id) => {
            const inst = instruments.get(id);
            const q = quotes.get(id);
            return (
              <li key={id}>
                <button className="row" aria-current={id === activeId} onClick={() => onSelect(id)}>
                  <span className="sym">{inst?.symbol ?? id}</span>
                  <span className="px">
                    {q && q !== 'error' ? formatIndian(q.last, 2) : q === 'error' ? 'n/a' : '…'}
                  </span>
                  <span className="nm">{inst?.name ?? 'Unknown instrument'}</span>
                  <span
                    className={`chg ${q && q !== 'error' && (q.changePct ?? 0) >= 0 ? 'up' : 'down'}`}
                  >
                    {q && q !== 'error' && q.changePct !== null
                      ? `${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(2)}%`
                      : ''}
                  </span>
                </button>
                <button
                  className="rm"
                  onClick={() => onRemove(id)}
                  aria-label={`Remove ${inst?.symbol ?? id} from watchlist`}
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
