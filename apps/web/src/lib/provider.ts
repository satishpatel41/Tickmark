import { MockMarketDataProvider, type MarketDataProvider } from '@tickmark/market-data';

let provider: MarketDataProvider | undefined;

/**
 * M1 runs the synthetic provider in the browser. M3 swaps this for an HTTP client that
 * implements the same `MarketDataProvider` interface (ADR-0003); callers do not change.
 */
export function getProvider(): MarketDataProvider {
  return (provider ??= new MockMarketDataProvider());
}

/** How many bars to request per timeframe (enough history to pan, light enough to load fast). */
export const BAR_COUNT: Record<string, number> = {
  '1m': 3000,
  '5m': 3000,
  '15m': 2500,
  '30m': 2500,
  '1h': 2000,
  '1D': 260,
};
