import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHART_VIEW,
  createDefaultWorkspace,
  parseChartViewState,
  parseWorkspaceState,
} from './state';
import { isIntraday, timeframeMs } from './timeframe';

describe('workspace state', () => {
  it('round-trips the default workspace through JSON', () => {
    const ws = createDefaultWorkspace();
    expect(parseWorkspaceState(JSON.parse(JSON.stringify(ws)))).toEqual(ws);
  });

  it.each([null, undefined, 42, 'x', {}, { version: 2 }, { version: 1, charts: [] }])(
    'falls back to a default workspace for unusable input %#',
    (raw) => {
      expect(parseWorkspaceState(raw)).toEqual(createDefaultWorkspace());
    },
  );

  it('rejects an unknown timeframe inside a chart panel', () => {
    const ws = createDefaultWorkspace();
    const bad = { ...ws, charts: [{ ...ws.charts[0]!, timeframe: '3m' }] };
    expect(parseWorkspaceState(bad)).toEqual(createDefaultWorkspace());
  });
});

describe('chart view state', () => {
  it('accepts the default view', () => {
    expect(parseChartViewState(DEFAULT_CHART_VIEW)).toEqual(DEFAULT_CHART_VIEW);
  });
  it('rejects out-of-range bar spacing and wrong versions', () => {
    expect(parseChartViewState({ ...DEFAULT_CHART_VIEW, barSpacing: 0 })).toBeNull();
    expect(parseChartViewState({ ...DEFAULT_CHART_VIEW, version: 2 })).toBeNull();
  });
});

describe('timeframes', () => {
  it('computes bucket lengths', () => {
    expect(timeframeMs('1m')).toBe(60_000);
    expect(timeframeMs('1h')).toBe(3_600_000);
    expect(isIntraday('1D')).toBe(false);
    expect(isIntraday('15m')).toBe(true);
  });
});
