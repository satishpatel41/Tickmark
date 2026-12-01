import { describe, expect, it } from 'vitest';
import { createCalendar, sessionOpenMs } from '../calendar';
import { validateBars } from '../validate';
import { UnknownInstrumentError } from '../provider';
import { MockMarketDataProvider } from './mock-provider';

const cal = createCalendar();
// Saturday: the latest completed session is Friday 2026-11-27.
const saturday = sessionOpenMs('2026-11-28') + 3_600_000;
const make = (now = saturday) => new MockMarketDataProvider({ now: () => now, calendar: cal });

describe('MockMarketDataProvider', () => {
  it('is deterministic for the same instrument and day', async () => {
    const a = await make().getBars({ instrumentId: 'NSE:EQ:TCS', timeframe: '5m', count: 200 });
    const b = await make().getBars({ instrumentId: 'NSE:EQ:TCS', timeframe: '5m', count: 200 });
    expect(a.bars).toEqual(b.bars);
  });

  it('serves labelled synthetic data that ends at Friday’s close and is not stale on Saturday', async () => {
    const r = await make().getBars({
      instrumentId: 'NSE:INDEX:NIFTY50',
      timeframe: '1m',
      count: 1000,
    });
    expect(r.synthetic).toBe(true);
    expect(r.source).toBe('synthetic-demo');
    expect(r.stale).toBe(false);
    expect(r.bars.at(-1)!.t).toBe(sessionOpenMs('2026-11-27') + 374 * 60_000);
  });

  it('produces valid, gap-free 1m data inside sessions on trading days only', async () => {
    const r = await make().getBars({
      instrumentId: 'NSE:EQ:RELIANCE',
      timeframe: '1m',
      count: 3000,
    });
    expect(validateBars(r.bars, { calendar: cal })).toEqual([]);
    expect(r.issues).toEqual([]);
  });

  it('keeps higher timeframes consistent with 1m data', async () => {
    const p = make();
    const m1 = await p.getBars({ instrumentId: 'NSE:EQ:INFY', timeframe: '1m', count: 375 });
    const d1 = await p.getBars({ instrumentId: 'NSE:EQ:INFY', timeframe: '1D', count: 1 });
    expect(d1.bars[0]!.o).toBe(m1.bars[0]!.o);
    expect(d1.bars[0]!.c).toBe(m1.bars.at(-1)!.c);
    expect(d1.bars[0]!.v).toBe(m1.bars.reduce((s, b) => s + b.v, 0));
    expect(d1.bars[0]!.h).toBe(Math.max(...m1.bars.map((b) => b.h)));
  });

  it('only returns completed minutes while the market is open', async () => {
    const now = sessionOpenMs('2026-11-30') + 10 * 60_000 + 30_000; // 09:25:30
    const r = await make(now).getBars({ instrumentId: 'NSE:EQ:SBIN', timeframe: '1m', count: 50 });
    expect(r.bars.at(-1)!.t).toBe(sessionOpenMs('2026-11-30') + 9 * 60_000); // 09:24 bar is complete
    expect(r.stale).toBe(false);
  });

  it('respects count and the paging bound', async () => {
    const p = make();
    const first = await p.getBars({ instrumentId: 'NSE:EQ:ITC', timeframe: '1D', count: 10 });
    expect(first.bars).toHaveLength(10);
    const older = await p.getBars({
      instrumentId: 'NSE:EQ:ITC',
      timeframe: '1D',
      count: 5,
      before: first.bars[0]!.t,
    });
    expect(older.bars.at(-1)!.t).toBeLessThan(first.bars[0]!.t);
  });

  it('throws for unknown instruments and searches by symbol or name', async () => {
    const p = make();
    await expect(
      p.getBars({ instrumentId: 'NSE:EQ:NOPE', timeframe: '1D', count: 1 }),
    ).rejects.toBeInstanceOf(UnknownInstrumentError);
    expect((await p.searchInstruments('rel'))[0]!.symbol).toBe('RELIANCE');
    expect((await p.searchInstruments('bank')).map((i) => i.symbol)).toEqual(
      expect.arrayContaining(['HDFCBANK', 'BANKNIFTY']),
    );
    expect(await p.searchInstruments('zzzz')).toEqual([]);
  });
});
