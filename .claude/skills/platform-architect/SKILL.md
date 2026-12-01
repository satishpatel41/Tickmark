---
name: platform-architect
description: Architect and implement a proprietary Indian-market charting and analytics platform. Use for cross-module design, roadmap, system boundaries, data flows, and technical decisions.
---
# Platform Architect Skill

## Mission
Build a proprietary charting and trading-analysis platform for Indian equities, indices, futures, and options. Do not treat it as a thin wrapper around TradingView.

## Principles
- Own the chart rendering, scripting runtime, screener, alerts, strategy engine, UI, and data abstraction.
- Use licensed market-data sources; never scrape or redistribute data without rights.
- Design for NSE/BSE market conventions, IST, trading sessions, corporate actions, symbol changes, expiry calendars, lot sizes and tick sizes.
- Keep modules independently testable and observable.
- Favor an MVP that can expand without rewriting core interfaces.

## Architecture boundaries
1. Web client: Next.js, TypeScript, responsive UI.
2. Chart core: candle/series model, rendering layer, overlays, drawing objects, viewport/time scale.
3. Market-data gateway: provider adapters, normalization, entitlements and caching.
4. Storage: time-series bars, reference data, fundamentals and user workspaces.
5. Analysis services: indicators, screener, alerts, strategy simulation and derivatives analytics.
6. API/auth: versioned APIs, user permissions, rate limits and audit events.
7. Jobs/streaming: ingest, aggregation, alert evaluation and scheduled tasks.

## Deliverables
For each task: state assumptions, module boundary, API/data contracts, implementation plan, tests, risks and migration impact. Update architecture docs when decisions change.
