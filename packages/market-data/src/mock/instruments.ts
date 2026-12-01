import { equityId, indexId, type Instrument } from '@tickmark/domain';

export interface MockInstrumentSpec extends Instrument {
  /** Illustrative starting price. NOT a real quote. */
  basePrice: number;
  /** Illustrative daily volatility (fraction). */
  dailyVol: number;
  /** Illustrative average volume per 1-minute bar. */
  avgMinuteVolume: number;
}

const base = { exchange: 'NSE', currency: 'INR', validFrom: '2000-01-01' } as const;

const eq = (symbol: string, name: string, basePrice: number, dailyVol: number, vol: number) =>
  ({
    ...base,
    id: equityId('NSE', symbol),
    segment: 'EQ',
    symbol,
    name,
    tickSize: 0.05,
    lotSize: 1,
    basePrice,
    dailyVol,
    avgMinuteVolume: vol,
  }) satisfies MockInstrumentSpec;

const idx = (symbol: string, name: string, basePrice: number, dailyVol: number) =>
  ({
    ...base,
    id: indexId('NSE', symbol),
    segment: 'INDEX',
    symbol,
    name,
    tickSize: 0.05,
    lotSize: 1,
    basePrice,
    dailyVol,
    avgMinuteVolume: 250_000,
  }) satisfies MockInstrumentSpec;

/** Synthetic fixture universe. Prices, volatility and volume are invented for demo/testing. */
export const MOCK_INSTRUMENTS: readonly MockInstrumentSpec[] = [
  idx('NIFTY50', 'Nifty 50', 24000, 0.0075),
  idx('BANKNIFTY', 'Nifty Bank', 52000, 0.0095),
  eq('RELIANCE', 'Reliance Industries Ltd', 1400, 0.012, 9000),
  eq('TCS', 'Tata Consultancy Services Ltd', 3300, 0.011, 2500),
  eq('HDFCBANK', 'HDFC Bank Ltd', 1000, 0.011, 12000),
  eq('INFY', 'Infosys Ltd', 1600, 0.012, 6000),
  eq('SBIN', 'State Bank of India', 800, 0.0135, 15000),
  eq('ITC', 'ITC Ltd', 420, 0.01, 30000),
];
