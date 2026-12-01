export type Exchange = 'NSE' | 'BSE';
export type Segment = 'EQ' | 'INDEX' | 'FUT' | 'OPT';
export type OptionType = 'CE' | 'PE';

/**
 * Instrument master record (see docs/03-database-schema.md).
 * `id` is the canonical, provider-independent identifier:
 *   cash/index:  `NSE:EQ:RELIANCE`, `NSE:INDEX:NIFTY50`
 *   derivatives: `NSE:FUT:NIFTY:2026-12-29`, `NSE:OPT:NIFTY:2026-12-29:24000:CE`
 * Provider symbols are mapped separately and never leak into `id`.
 */
export interface Instrument {
  id: string;
  exchange: Exchange;
  segment: Segment;
  symbol: string;
  name: string;
  currency: 'INR';
  tickSize: number;
  lotSize: number;
  /** ISO date (IST) — derivatives only. */
  expiry?: string;
  strike?: number;
  optionType?: OptionType;
  /** ISO date (IST) from which this record is valid. */
  validFrom: string;
  validTo?: string;
}

export function equityId(exchange: Exchange, symbol: string): string {
  return `${exchange}:EQ:${symbol}`;
}

export function indexId(exchange: Exchange, symbol: string): string {
  return `${exchange}:INDEX:${symbol}`;
}
