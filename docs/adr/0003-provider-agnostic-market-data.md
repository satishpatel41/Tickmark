# ADR-0003: All market data flows through a `MarketDataProvider` interface

- Status: accepted · Date: 2026-12-01

## Context

Data licensing for NSE/BSE is unresolved and vendors differ in latency, depth and format. The UI must be buildable and testable now.

## Decision

Define `MarketDataProvider` and `BarsResult` (provenance, `synthetic`, `stale`, `issues`) in `packages/market-data`. M1 ships a deterministic, labelled **synthetic** provider that honours the real contract (calendar, sessions, completed bars, staleness). Real adapters run server-side behind the same shape (M3); the UI swaps in an HTTP implementation.

## Consequences

- UI, engine and tests don't depend on any vendor; failover and entitlements slot in behind the interface.
- Synthetic data is always badged; it cannot be mistaken for exchange data.
  − The mock must be kept honest (its tests assert contract behaviour, not just shape).
  − Vendor quirks (revisions, late ticks) will extend `BarsResult` — additive changes only.
