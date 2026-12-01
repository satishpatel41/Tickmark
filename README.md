# Tickmark

Proprietary charting workspace for NSE/BSE markets — own chart engine, UI, and (planned) scripting, screener, alerts, derivatives and backtesting. Built milestone by milestone; **current state: M1 (charting workspace shell) complete.**

> ⚠️ Market data in this build is **synthetic demo data** (clearly labelled in the UI). No licensed feed is connected. Verify provider terms and redistribution rights before any production use.

## Quick start

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm check          # format + lint + typecheck + unit tests
pnpm build && PW_CHROMIUM_PATH=/path/to/chrome pnpm e2e   # end-to-end (PW_CHROMIUM_PATH optional)
```

Requires Node ≥ 22 and pnpm 10.

## What works in M1

Candles / OHLC / line / area / baseline + volume · pan, zoom, crosshair, keyboard & touch · linear / log / percent scales · IST session-aware axis · Indian number grouping (lakh/crore volume) · symbol palette (Ctrl/⌘+K) · watchlist · light/dark/auto · persisted workspace · loading / empty / error / stale / synthetic states · responsive down to phone width.

## Docs

|                                                           |                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [Skills analysis](docs/00-skills-analysis.md)             | [Architecture](docs/01-architecture.md)                                          |
| [Monorepo structure](docs/02-monorepo-structure.md)       | [Database schema](docs/03-database-schema.md) · [`db/schema.sql`](db/schema.sql) |
| [APIs & interfaces](docs/04-api-and-interfaces.md)        | [Roadmap](docs/05-roadmap.md)                                                    |
| [Coding standards & testing](docs/06-coding-standards.md) | [UX spec](docs/07-ux-spec.md)                                                    |
| [ADRs](docs/adr/)                                         |                                                                                  |

## Layout

`apps/web` (Next.js) · `packages/domain` · `packages/market-data` · `packages/chart-engine` · `db/` · `docs/` · `e2e/`
