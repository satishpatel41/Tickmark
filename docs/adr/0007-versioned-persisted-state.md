# ADR-0007: Persisted state is zod-validated and versioned

- Status: accepted · Date: 2026-12-01

## Context

Workspaces, chart views and (soon) drawings/scripts persist across releases and devices. Corrupt or old data must never crash the app.

## Decision

Each persisted shape has a `version` literal and a zod schema in `@tickmark/domain`. Reads use `safeParse` and fall back to defaults (`parseWorkspaceState` never throws). Shape changes add a new version plus a pure migration; old parsers stay until data is migrated. The same schemas validate localStorage (M1), API bodies and `jsonb` (M3).

## Consequences

- Resilient to corruption, blocked storage and downgrades; one validation story across client/server.
  − A bad payload silently resets to defaults in M1; M3 should keep the rejected payload for support/debugging.
