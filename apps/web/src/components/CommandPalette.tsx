'use client';

import type { Instrument } from '@tickmark/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { getProvider } from '@/lib/provider';

interface Props {
  onSelect: (instrument: Instrument) => void;
  onClose: () => void;
}

export function CommandPalette({ onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Instrument[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    getProvider()
      .searchInstruments(query, 20)
      .then((r) => {
        if (cancelled) return;
        setResults(r);
        setActive(0);
      })
      .catch(() => !cancelled && setResults([]));
    return () => {
      cancelled = true;
    };
  }, [query]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      const pick = results[active];
      if (pick) onSelect(pick);
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Symbol search"
        onKeyDown={onKeyDown}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search symbol or company…"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          spellCheck={false}
          autoComplete="off"
        />
        <ul id={listId} role="listbox" aria-label="Matching instruments">
          {results.map((r, i) => (
            <li
              key={r.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => onSelect(r)}
            >
              <span>
                <span className="sym">{r.symbol}</span>
                <span className="nm">{r.name}</span>
              </span>
              <span className="seg">
                {r.exchange} ·{' '}
                {r.segment === 'INDEX' ? 'Index' : r.segment === 'EQ' ? 'Equity' : r.segment}
              </span>
            </li>
          ))}
        </ul>
        {results.length === 0 && <p className="empty">No instruments match “{query}”.</p>}
        <footer>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>Esc</kbd> close
          </span>
        </footer>
      </div>
    </div>
  );
}
