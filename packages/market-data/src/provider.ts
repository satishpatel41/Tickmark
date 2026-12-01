import type { Bar, BarIssue, Instrument, Timeframe } from '@tickmark/domain';

export interface BarsRequest {
  instrumentId: string;
  timeframe: Timeframe;
  /** Maximum number of bars to return, newest last. */
  count: number;
  /** Optional upper bound (exclusive, epoch ms) for paging back through history. */
  before?: number;
}

export interface BarsResult {
  instrumentId: string;
  timeframe: Timeframe;
  bars: Bar[];
  /** Provenance: which adapter produced the data. */
  source: string;
  /** True when data is generated, not exchange data. The UI must label it. */
  synthetic: boolean;
  /** Epoch ms when the result was produced. */
  asOf: number;
  stale: boolean;
  staleReason?: string;
  issues: BarIssue[];
}

/**
 * The only way application code obtains market data (ADR-0003). Real vendor adapters implement
 * the same interface behind the market-data gateway service; the UI never knows the difference.
 */
export interface MarketDataProvider {
  listInstruments(): Promise<Instrument[]>;
  getInstrument(id: string): Promise<Instrument | null>;
  searchInstruments(query: string, limit?: number): Promise<Instrument[]>;
  getBars(req: BarsRequest): Promise<BarsResult>;
}

export class UnknownInstrumentError extends Error {
  constructor(id: string) {
    super(`Unknown instrument: ${id}`);
    this.name = 'UnknownInstrumentError';
  }
}
