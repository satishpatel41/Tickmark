# System architecture

## Goals and non-goals

**Goals:** own chart engine, UI, scripting, analytics; licensed Indian-market data; modular, independently testable; start small, extend without rewriting contracts.
**Non-goals (for now):** order routing/brokerage, social features, native apps, depending on TradingView libraries.

## Context diagram

```mermaid
flowchart LR
  subgraph Client["Browser — apps/web (Next.js, React)"]
    UI[Workspace UI] --> CE[chart-engine<br/>canvas renderer]
    UI --> MDC[market-data client<br/>MarketDataProvider]
    UI --> WS[(workspace state<br/>localStorage → API)]
  end
  subgraph Services["Backend (M3+)"]
    API[API gateway<br/>REST + WS, auth, entitlements]
    MDG[Market-data gateway<br/>adapters, normalise, validate]
    ANA[Analysis services<br/>indicators, screener, alerts, backtest]
    JOBS[Jobs / streaming<br/>ingest, aggregate, alert eval]
  end
  subgraph Store["Storage"]
    PG[(Postgres + TimescaleDB)]
    CACHE[(Redis cache / pub-sub)]
  end
  VENDORS[[Licensed vendors / exchange feeds]]
  MDC -- HTTP/WS --> API
  API --> MDG --> PG
  API --> ANA --> PG
  JOBS --> PG
  JOBS --> CACHE
  VENDORS --> MDG
```

## Module boundaries (platform-architect §Architecture boundaries)

| #   | Module                                                           | Package / location                  | Depends on              | Status                          |
| --- | ---------------------------------------------------------------- | ----------------------------------- | ----------------------- | ------------------------------- |
| 1   | Web client                                                       | `apps/web`                          | all packages            | **M1 built**                    |
| 2   | Chart core (model, scales, renderer, interaction)                | `packages/chart-engine`             | `domain`                | **M1 built**                    |
| 3   | Market-data (contracts, calendar, aggregation, validation, mock) | `packages/market-data`              | `domain`                | **M1 built** (adapters M3)      |
| 4   | Domain contracts & state schemas                                 | `packages/domain`                   | `zod`                   | **M1 built**                    |
| 5   | Storage                                                          | `db/schema.sql`                     | —                       | Designed, parses; applied in M3 |
| 6   | API / auth                                                       | `services/api`                      | `domain`, `market-data` | M3                              |
| 7   | Analysis services                                                | `packages/indicators`, `services/*` | `domain`                | M2+                             |
| 8   | Jobs / streaming                                                 | `services/jobs`                     | `market-data`           | M3+                             |

**Dependency rule (enforced by review and, in M2, by an ESLint boundary rule):** `domain` ← `market-data`, `chart-engine` ← `apps/*`/`services/*`. `chart-engine` never imports `market-data` (it is exchange-agnostic); the web app is the only place they meet.

## Key data flows

**Chart load (M1 → M3 unchanged for the UI):**
`ChartPane` → `MarketDataProvider.getBars({instrument, timeframe, count})` → `BarsResult{bars, source, synthetic, stale, issues}` → `Chart.setData()` → canvas. Provider is swapped from `MockMarketDataProvider` to an HTTP client without touching the UI.

**Ingest (M3):** vendor adapter → normalise to `Bar` → `validateBars` → write `bar_1m` + `data_issue` → continuous aggregates → cache invalidation → WS fan-out.

**Persist:** `WorkspaceState` (zod-validated, versioned) → localStorage in M1 → `workspace.state jsonb` via API in M3. Same schema both sides.

## Chart engine design (chart-engine skill)

```
Chart (facade, owns state + rAF scheduling)
 ├─ TimeScale     index-based x axis, zoom/pan clamping           (pure, tested)
 ├─ PriceScale    linear | log | percent, autoscale, 1-2-5 ticks  (pure, tested)
 ├─ computeLayout panes: price + volume + axes                     (pure, tested)
 ├─ renderFrame   RenderFrame → canvas calls                       (pure fn, tested via recording ctx)
 └─ interaction   pointer/touch/wheel/keyboard → Chart methods     (DOM, tested in jsdom)
```

Planned seams: **drawings layer** (anchors in data space, hit-testing, serialised) and **indicator panes** slot into `Layout`/`renderFrame` in M2 without changing `Chart`'s public API; **multi-chart grid** is a layout manager above `Chart` instances (M4).

Rendering is Canvas 2D with device-pixel snapping. Rationale and WebGL escape hatch: ADR-0004.

## Cross-cutting

- **Observability:** services emit structured logs + OpenTelemetry traces; ingest exposes lag per instrument (feeds the stale badge).
- **Security:** versioned APIs, per-user entitlements checked server-side, rate limits, audit events, zod validation at every boundary, no secrets in the client. Detailed in `qa-security` milestone gates.
- **Performance budget (M1 measured informally, formal in M2):** initial chart interactive < 1.5 s on desktop; pan/zoom at 60 fps for ≥ 5 000 bars; main thread task < 50 ms.
- **Failure modes surfaced in UI:** loading, empty, error+retry, stale, synthetic, data-issue count, (entitlement-denied from M3).

## Risks

| Risk                                          | Mitigation                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Data licensing for NSE/BSE redistribution     | Provider interface + entitlement keys; legal review before M3 go-live; synthetic data only until then |
| Canvas performance with many indicators/panes | Profile first (budget above); viewport-bounded drawing already; WebGL path in ADR-0004                |
| Index-based axis hides true time gaps         | Axis labels roll dates; gap/stale badges; documented trade-off (ADR-0005)                             |
| Holiday calendar correctness                  | Injected, loaded from `trading_calendar`; mock uses weekends only and says so                         |
| Scope creep                                   | One milestone at a time, each with tests (see roadmap)                                                |
