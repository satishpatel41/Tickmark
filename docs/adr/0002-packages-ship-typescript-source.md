# ADR-0002: Internal packages export TypeScript source, no build step

- Status: accepted · Date: 2026-12-01

## Context

Internal packages are only consumed inside the repo. Per-package builds add config, watch processes and stale-output bugs.

## Decision

`package.json` `exports` point at `src/index.ts`. Next.js transpiles them (`transpilePackages`); Vitest and `tsc` read source directly.

## Consequences

- Zero build orchestration; instant feedback; go-to-definition lands in source.
  − Packages cannot be published as-is; a build step is added if/when one must be (e.g. an SDK).
  − Every consumer must be able to compile TS (true for Next, Vitest, Node ≥ 22 with a loader).
