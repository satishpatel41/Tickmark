# Skills analysis

Source: `indian_charting_platform_skills.zip` (12 skills, copied to `.claude/skills/`). The four requested for this phase are analysed in depth; the rest are mapped to milestones so interfaces are shaped for them now.

## The four primary skills

| Skill                  | What it demands                                                                                                                                                                                                                                                                                                                                  | Where it lands                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| **platform-architect** | Own chart rendering, scripting, screener, alerts, strategy engine, UI and data abstraction; licensed data only; NSE/BSE conventions (IST, sessions, corporate actions, symbol changes, expiries, lot/tick sizes); independently testable modules; deliverables per task = assumptions, boundary, contracts, plan, tests, risks, migration impact | `docs/01-architecture.md`, ADRs, module boundaries |
| **product-ux**         | Chart-first workspace; watchlist/screener/alerts/script/strategy/fundamentals/options surfaces; shortcuts + command palette; responsive; light/dark; **no TradingView trade dress**; loading/empty/error/stale/entitlement states                                                                                                                | `docs/07-ux-spec.md`, `apps/web`                   |
| **market-data**        | Provider-agnostic layer; canonical instrument/bar/quote; UTC internally, IST at display; provenance + quality flags; validate duplicates/gaps/out-of-order/malformed; session-respecting aggregation; **never fabricate data**; surface staleness; replay-fixture tests                                                                          | `packages/market-data`, `db/schema.sql`            |
| **chart-engine**       | Owned engine (no TradingView/Lightweight Charts as core); candles/OHLC/line/area/baseline/volume; pan/zoom/crosshair/autoscale/log/percent; separate model/renderer/interaction/drawing/data-adapter/layout; serializable **versioned** state; tests for viewport math; keyboard/mouse/touch                                                     | `packages/chart-engine`                            |

## Cross-cutting requirements extracted

1. **Data honesty** — synthetic data is labelled in the UI; staleness is computed, not assumed; gaps are reported, not filled.
2. **Time** — epoch-ms UTC everywhere; IST (+05:30, no DST) formatting only at the edges; index-based time axis so non-trading time never takes pixels.
3. **Versioned persistence** — every persisted shape has a `version` literal and a parse-or-default path (ADR-0007).
4. **Licensing** — the platform never assumes data rights; a provider adapter must declare its entitlement key. Milestone 1 ships only synthetic data.
5. **No copying** — original visual language, original scripting syntax (see `scripting-language` skill), original icon set.

## Remaining skills → milestones

| Skill                      | Milestone  | Interface prepared now                                                  |
| -------------------------- | ---------- | ----------------------------------------------------------------------- |
| indicator-library          | M2         | `Bar[]` columnar-friendly input, overlay/pane output contract in engine |
| chart-engine (drawings)    | M2         | drawing anchors stored as (ts, price), never pixels (`drawing` table)   |
| market-data (real vendors) | M3         | `MarketDataProvider` interface + `data_issue`, `symbol_mapping` tables  |
| fundamentals               | M4         | `corporate_action` table; adjustment applied at read time               |
| scripting-language         | M5         | `script` table, `language_version`                                      |
| screener                   | M6         | reads derived daily bars + indicator library                            |
| alerts                     | M7         | `alert`, `alert_event` tables; evaluation worker boundary               |
| derivatives                | M8         | `instrument` already models FUT/OPT, expiry, strike, lot size           |
| backtesting                | M9         | deterministic indicator + cost model; reproducible runs                 |
| qa-security                | continuous | CI gate in `docs/06-coding-standards.md`                                |

## Assumptions made (flagged for your review)

- Web-first (Next.js); desktop/mobile apps are out of scope. Responsive web covers tablet/phone.
- Single-user local persistence in M1; accounts/auth arrive with the API service (M3).
- Milestone numbering is ours, not the skills'. Order is adjustable (see roadmap).
- Prices rendered as doubles on the client; stored as `NUMERIC` server-side.
