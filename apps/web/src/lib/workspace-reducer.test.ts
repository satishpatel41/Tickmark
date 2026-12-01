import { describe, expect, it } from 'vitest';
import { createDefaultWorkspace } from '@tickmark/domain';
import { activeChart, workspaceReducer } from './workspace-reducer';
import { STORAGE_KEY, loadWorkspace, saveWorkspace } from './workspace-storage';

describe('workspaceReducer', () => {
  const base = createDefaultWorkspace();

  it('changes instrument and timeframe on the active chart only', () => {
    let s = workspaceReducer(base, { type: 'setInstrument', instrumentId: 'NSE:EQ:TCS' });
    s = workspaceReducer(s, { type: 'setTimeframe', timeframe: '1D' });
    expect(activeChart(s)).toMatchObject({ instrumentId: 'NSE:EQ:TCS', timeframe: '1D' });
    expect(base.charts[0]!.instrumentId).toBe('NSE:INDEX:NIFTY50'); // immutable
  });

  it('patches the view without touching other fields', () => {
    const s = workspaceReducer(base, {
      type: 'patchView',
      patch: { scaleMode: 'log', showVolume: false },
    });
    expect(activeChart(s).view).toMatchObject({
      scaleMode: 'log',
      showVolume: false,
      seriesType: 'candles',
      version: 1,
    });
  });

  it('manages the watchlist without duplicates', () => {
    let s = workspaceReducer(base, { type: 'watchlistAdd', instrumentId: 'NSE:EQ:SBIN' });
    s = workspaceReducer(s, { type: 'watchlistAdd', instrumentId: 'NSE:EQ:SBIN' });
    expect(s.watchlist.filter((x) => x === 'NSE:EQ:SBIN')).toHaveLength(1);
    s = workspaceReducer(s, { type: 'watchlistRemove', instrumentId: 'NSE:EQ:SBIN' });
    expect(s.watchlist).not.toContain('NSE:EQ:SBIN');
  });

  it('toggles panels and theme', () => {
    expect(workspaceReducer(base, { type: 'toggleWatchlist' }).watchlistOpen).toBe(
      !base.watchlistOpen,
    );
    expect(workspaceReducer(base, { type: 'setTheme', theme: 'dark' }).theme).toBe('dark');
  });
});

describe('workspace storage', () => {
  const memory = (initial?: string): Storage & { data: Map<string, string> } => {
    const data = new Map<string, string>(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
    return {
      data,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    } as unknown as Storage & { data: Map<string, string> };
  };

  it('round-trips a workspace', () => {
    const s = workspaceReducer(createDefaultWorkspace(), {
      type: 'setInstrument',
      instrumentId: 'NSE:EQ:ITC',
    });
    const store = memory();
    expect(saveWorkspace(store, s)).toBe(true);
    expect(loadWorkspace(store)).toEqual(s);
  });

  it('falls back to defaults for corrupt JSON, old shapes and missing storage', () => {
    expect(loadWorkspace(memory('{not json'))).toEqual(createDefaultWorkspace());
    expect(loadWorkspace(memory('{"version":0}'))).toEqual(createDefaultWorkspace());
    expect(loadWorkspace(null)).toEqual(createDefaultWorkspace());
  });

  it('reports failure instead of throwing when storage rejects writes', () => {
    const full = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(saveWorkspace(full, createDefaultWorkspace())).toBe(false);
    expect(saveWorkspace(null, createDefaultWorkspace())).toBe(false);
  });
});
