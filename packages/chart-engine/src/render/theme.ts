export interface ChartTheme {
  background: string;
  text: string;
  textMuted: string;
  grid: string;
  border: string;
  up: string;
  down: string;
  line: string;
  crosshair: string;
  labelBackground: string;
  labelText: string;
  font: string;
}

const font = '11px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const lightTheme: ChartTheme = {
  background: '#ffffff',
  text: '#1f2933',
  textMuted: '#6b7785',
  grid: '#eef1f4',
  border: '#d7dce2',
  up: '#0f9d6b',
  down: '#d6334a',
  line: '#2459d6',
  crosshair: '#6b7785',
  labelBackground: '#1f2933',
  labelText: '#ffffff',
  font,
};

export const darkTheme: ChartTheme = {
  background: '#10151c',
  text: '#d9e0e8',
  textMuted: '#8794a3',
  grid: '#1b232d',
  border: '#2b3542',
  up: '#26b585',
  down: '#ef5a70',
  line: '#6b95ff',
  crosshair: '#8794a3',
  labelBackground: '#d9e0e8',
  labelText: '#10151c',
  font,
};
