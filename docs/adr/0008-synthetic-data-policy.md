# ADR-0008: Synthetic data is allowed for development only, and always labelled

- Status: accepted · Date: 2026-12-01

## Context

No licensed feed is available yet; the skills prohibit scraping/redistribution and fabricating data.

## Decision

The mock provider is deterministic (seeded per instrument+day), flagged `synthetic: true`, source `synthetic-demo`, and surfaced as a persistent badge and status-bar label. Instruments, prices, volatility and volumes are invented. It follows real conventions (calendar, session, tick size) so UI/engine behaviour is realistic.

## Consequences

- Demos and tests are reproducible; nothing resembles real quotes by intent.
  − Prices drift to levels unlike the real market over long horizons (e.g. NIFTY50 ≈ 32 000 in the demo) — acceptable and a reminder it is not real.
  − Production builds must refuse to start the mock provider (add a guard in M3).
