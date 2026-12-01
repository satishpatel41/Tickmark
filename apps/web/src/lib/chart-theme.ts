import { darkTheme, lightTheme, type ChartTheme } from '@tickmark/chart-engine';

/** Chart colours come from the same CSS variables as the rest of the UI, so they cannot drift. */
export function readChartTheme(el: HTMLElement, mode: 'light' | 'dark'): ChartTheme {
  const fallback = mode === 'dark' ? darkTheme : lightTheme;
  const cs = getComputedStyle(el);
  const v = (name: string, d: string) => cs.getPropertyValue(name).trim() || d;
  return {
    ...fallback,
    background: v('--chart-bg', fallback.background),
    text: v('--text', fallback.text),
    textMuted: v('--muted', fallback.textMuted),
    grid: v('--chart-grid', fallback.grid),
    border: v('--border', fallback.border),
    up: v('--up', fallback.up),
    down: v('--down', fallback.down),
    line: v('--accent', fallback.line),
    crosshair: v('--muted', fallback.crosshair),
    labelBackground: v('--label-bg', fallback.labelBackground),
    labelText: v('--label-fg', fallback.labelText),
  };
}
