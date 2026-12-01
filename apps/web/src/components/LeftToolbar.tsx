'use client';

const ICON = {
  cursor: 'M5 3l12 8-5 1.5L9.5 18z',
  trend: 'M4 18L18 6M4 18h0M18 6h0',
  hline: 'M3 12h18',
  rect: 'M5 7h14v10H5z',
  fib: 'M4 6h16M4 11h16M4 16h16M4 20h16',
  measure: 'M4 16L16 4l4 4L8 20z',
  text: 'M6 6h12M12 6v12',
};

const TOOLS: Array<{ key: keyof typeof ICON; label: string; enabled: boolean }> = [
  { key: 'cursor', label: 'Crosshair', enabled: true },
  { key: 'trend', label: 'Trend line', enabled: false },
  { key: 'hline', label: 'Horizontal line', enabled: false },
  { key: 'rect', label: 'Rectangle', enabled: false },
  { key: 'fib', label: 'Fib retracement', enabled: false },
  { key: 'measure', label: 'Measure', enabled: false },
  { key: 'text', label: 'Text', enabled: false },
];

/** Drawing tools are visible but disabled until Milestone 2 so the layout is final. */
export function LeftToolbar() {
  return (
    <nav className="toolbar" aria-label="Drawing tools">
      {TOOLS.map((t) => (
        <button
          key={t.key}
          className="btn"
          aria-pressed={t.enabled}
          aria-disabled={!t.enabled}
          aria-label={t.enabled ? t.label : `${t.label} (available in Milestone 2)`}
          title={t.enabled ? t.label : `${t.label} — coming in Milestone 2`}
          onClick={(e) => !t.enabled && e.preventDefault()}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={ICON[t.key]} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ))}
    </nav>
  );
}
