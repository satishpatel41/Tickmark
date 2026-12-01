# Development roadmap

Rule: **one milestone at a time, each vertical, demoable and covered by automated tests.** Each milestone ends with: docs updated, ADRs for new decisions, `pnpm check` + `pnpm e2e` green.

| #      | Milestone                | Scope                                                                                                                                                                                                                         | Exit criteria                                                                        | Status  |
| ------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------- |
| **M0** | Foundations              | Architecture, monorepo, schema, API design, standards, test infra, ADRs                                                                                                                                                       | docs reviewed; CI-equivalent `pnpm check` green                                      | ✅ done |
| **M1** | Charting workspace shell | Chart engine core (candles/OHLC/line/area/baseline, volume, pan/zoom/crosshair, lin/log/%, IST axis, keyboard/touch), workspace UI, symbol palette, watchlist, synthetic provider, persistence, states                        | unit + jsdom + e2e tests; 3 viewports screenshot-verified                            | ✅ done |
| **M2** | Drawings & indicators    | Drawing layer (trendline, h/v line, ray, rectangle, text, fib, measure) with hit-test/select/edit/undo; `packages/indicators` (SMA, EMA, RSI, MACD, BB, VWAP, volume MA) + overlay/separate panes + inputs/styling; persisted | golden-value indicator tests; drawing hit-test tests; interaction e2e                |
| **M3** | Real data path           | `services/api`, Postgres/Timescale applied, ingest job, first licensed vendor adapter (after licence review), HTTP `MarketDataProvider`, auth + entitlements, WS streaming + stale badge, server-side workspaces              | replay-fixture tests incl. reconnect; contract tests shared client/server; load test |
| **M4** | Multi-chart & workspace  | Grid layouts (2h/2v/4), synced crosshair/time range, symbol/timeframe link groups, workspace v2 migration, weekly/monthly timeframes, corporate-action adjustment                                                             | migration tests; sync tests; a11y pass                                               |
| **M5** | Scripting language       | Original syntax, parser, type checker, sandboxed runtime, editor with diagnostics                                                                                                                                             | grammar + semantic tests; sandbox limit tests                                        |
| **M6** | Screener                 | Filters over derived data, saved scans, results → watchlist                                                                                                                                                                   | determinism + perf tests                                                             |
| **M7** | Alerts                   | Price/indicator/drawing alerts, lifecycle, delivery channels                                                                                                                                                                  | idempotency, expiry, dedupe tests                                                    |
| **M8** | Derivatives              | Option chain, Greeks, OI, expiry calendar, lot sizes                                                                                                                                                                          | pricing golden tests                                                                 |
| **M9** | Backtesting              | Cost model (STT, brokerage, slippage), metrics, reproducible runs                                                                                                                                                             | determinism tests                                                                    |

## Immediate next step (proposed): M2

Start with the indicator library (pure, easy to verify) → overlay rendering → separate panes → drawings. Drawings need a decision on interaction model (ADR-0009 to write at M2 start).

## Open decisions needing the product owner

1. Which vendor(s) / licence tier for NSE/BSE data (gates M3 go-live, not M3 development).
2. Auth provider (own vs managed).
3. Hosting target (affects Timescale vs managed alternatives).
4. Whether weekly/monthly timeframes should precede multi-chart (currently M4).
