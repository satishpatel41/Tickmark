# ADR-0005: Index-based (category) time axis

- Status: accepted · Date: 2026-12-01

## Context

Indian equities trade 09:15–15:30 IST on weekdays; a continuous time axis wastes space on nights, weekends and holidays and needs a holiday calendar in the renderer.

## Decision

Bars sit at fixed pixel pitch by **index**; `TimeScale` converts index↔x. Labels are looked up from bar timestamps (time of day, rolling to date at day change; daily rolls to month/year). The engine is exchange-agnostic and takes a fixed UTC offset for formatting.

## Consequences

- No calendar dependency in the engine; gap-free, readable charts; simple viewport math (well tested).
  − Visual spacing does not reflect elapsed wall time (e.g. a holiday looks like adjacent bars). Mitigations: date roll-over labels, gap/stale indicators, validation issues.
  − Features needing true time spacing (e.g. drawings projected into the future beyond data) require extrapolating by timeframe + calendar — handled in M2 drawing design.
