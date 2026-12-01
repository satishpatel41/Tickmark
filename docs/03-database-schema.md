# Database schema

DDL: [`db/schema.sql`](../db/schema.sql) — PostgreSQL 16 + TimescaleDB. It is syntax-checked (parses as valid PostgreSQL) but **not yet executed** against a live Timescale instance; first real application is Milestone 3.

## Principles

- **UTC everywhere** (`timestamptz`); `bar_1d.day` and calendar dates are IST dates.
- **Raw, unadjusted prices** stored; split/bonus adjustment is applied at read time from `corporate_action` so history can be re-adjusted without rewriting data.
- **1-minute is the base**; higher timeframes are derived (Timescale continuous aggregates anchored to the 09:15 IST session open — same rule as `aggregateBars`). Daily uses the exchange EOD table when available.
- **Provenance and quality are columns**, not afterthoughts: `source`, `quality` bitmask, and a `data_issue` ledger. Issues are detected, never auto-repaired.
- **Canonical IDs** (`NSE:EQ:RELIANCE`, `NSE:OPT:NIFTY:2026-12-29:24000:CE`) are provider-independent; vendor symbols live in `symbol_mapping` with validity windows.
- **Integrity in the database:** CHECK constraints for OHLC consistency, derivative fields, volumes, validity ranges.

## Entity overview

```mermaid
erDiagram
  instrument ||--o{ symbol_mapping : "mapped by"
  instrument ||--o{ bar_1m : has
  instrument ||--o{ bar_1d : has
  instrument ||--o{ corporate_action : has
  instrument ||--o{ data_issue : flags
  instrument ||--o{ instrument : "underlying of"
  app_user ||--o{ workspace : owns
  app_user ||--o{ watchlist : owns
  watchlist ||--o{ watchlist_item : contains
  app_user ||--o{ drawing : draws
  app_user ||--o{ entitlement : granted
  app_user ||--o{ script : writes
  app_user ||--o{ alert : sets
  alert ||--o{ alert_event : fires
```

## Table groups

| Group       | Tables                                                                                  | Notes                                                                                                                                             |
| ----------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reference   | `instrument`, `symbol_mapping`, `symbol_change`, `trading_calendar`, `corporate_action` | calendar is the **only** source of holidays/special sessions                                                                                      |
| Time series | `bar_1m` (hypertable, 7-day chunks, compressed after 30 d), `bar_1d`, `data_issue`      | PK `(instrument_id, ts)` makes duplicates impossible by construction                                                                              |
| User        | `app_user`, `entitlement`, `workspace`, `watchlist(_item)`, `drawing`                   | `workspace.state` / `drawing.payload` are jsonb validated by `@tickmark/domain` zod schemas on read and write; `schema_version` drives migrations |
| Later       | `script` (M5), `alert`/`alert_event` (M7), `audit_event`                                | declared now to fix boundaries                                                                                                                    |

## Query patterns (indexes already match)

- Chart load: `SELECT … FROM bar_1m WHERE instrument_id=$1 AND ts < $2 ORDER BY ts DESC LIMIT $3` → PK range scan.
- Symbol search: `instrument_symbol_idx` on `(exchange, segment, symbol)`; add trigram index when fuzzy search moves server-side.
- Option chain (M8): `instrument_underlying_expiry_idx`.
- Open data issues dashboard: partial index `data_issue_open_idx`.

## Migrations

Plain SQL migrations (ADR-0008 to be written with M3 when a migration tool is chosen). JSON document changes go through zod schema versions + pure migration functions, not SQL.

## Open questions

- Exact exchange EOD sources and whether `bar_1d` can be fully derived or must be vendor-authoritative (decide with licensing).
- Tick-level / quote storage: out of scope until streaming (M3+); likely a separate hypertable or object storage.
