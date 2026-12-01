# ADR-0001: pnpm monorepo, strict TypeScript, one language end to end

- Status: accepted · Date: 2026-12-01

## Context

Chart engine, UI, contracts, future scripting runtime and services share types (bars, instruments, persisted state). Modules must be independently testable.

## Decision

Single pnpm-workspace monorepo (`apps/*`, `packages/*`), TypeScript `strict` everywhere, Vitest for unit/DOM, Playwright for e2e.

## Consequences

- One source of truth for contracts (zod schemas double as types); atomic cross-module changes; fast shared tooling.
  − Python data tooling (if needed later) lives outside the TS toolchain and talks via the API/DB.
  − Workspace discipline required (dependency rule in `01-architecture.md`).

## Alternatives considered

Polyrepo (contract drift, slow cross-cutting change); Nx/Turborepo (not needed at this size — revisit when CI times hurt).
