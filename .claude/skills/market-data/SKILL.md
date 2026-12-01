---
name: market-data
description: Build reliable licensed market-data ingestion, normalization, storage, streaming and timeframe aggregation for Indian markets.
---
# Market Data Skill

## Scope
Create a provider-agnostic data layer for NSE/BSE equities, indices, futures and options. Provider availability, latency, history depth and redistribution rights must be verified.

## Normalized entities
- Instrument master: canonical ID, exchange, segment, symbol, name, expiry, strike, option type, lot size, tick size and validity dates.
- Bar: instrument ID, timeframe, timestamp (UTC internally), OHLC, volume, optional open interest and source metadata.
- Quote: last price, bid/ask, quantities, volume, OI, exchange timestamp and provider timestamp.
- Corporate action and calendar entities.

## Rules
- Store timestamps consistently; display in Asia/Kolkata.
- Preserve source provenance and data quality flags.
- Validate duplicates, gaps, out-of-order events, malformed records and symbol mappings.
- Aggregate lower timeframe bars into higher timeframes with session boundaries respected.
- Never silently fabricate missing data. Surface stale-data status.
- Use provider adapters and failover where licensed.
- Document historical-data limitations and exchange holiday/expiry calendar handling.

## Tests
Replay fixture data; test aggregation, daylight/time-zone handling, gaps, symbol changes, expiry mapping and reconnect behavior.
