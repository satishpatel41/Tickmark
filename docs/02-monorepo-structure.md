# Monorepo structure

pnpm workspaces; TypeScript strict; packages ship **TypeScript source** (no build step) and are transpiled by the consumer (ADR-0002).

```
tickmark/
├─ apps/
│  └─ web/                     Next.js 16 app (App Router, React 19)
│     └─ src/{app,components,lib}
├─ packages/
│  ├─ domain/                  Types + zod schemas: Bar, Instrument, Timeframe, persisted state
│  ├─ market-data/             Provider contract, IST calendar, aggregation, validation,
│  │                           staleness, deterministic synthetic provider
│  └─ chart-engine/            TimeScale, PriceScale, layout, renderer, interaction, Chart
├─ db/schema.sql               Postgres + TimescaleDB schema (applied in M3)
├─ docs/                       Architecture, schema, APIs, roadmap, standards, ADRs
├─ e2e/                        Playwright specs (+ screenshots)
├─ .claude/skills/             The 12 agent skills this project follows
├─ tsconfig.base.json  eslint.config.mjs  vitest.config.ts  playwright.config.ts
└─ pnpm-workspace.yaml
```

Planned additions (not created yet, to avoid empty scaffolding): `services/api` (M3), `services/jobs` (M3), `packages/indicators` (M2), `packages/script` (M5), `packages/ui` (only if a second app appears).

## Naming & imports

- Scope `@tickmark/*`. Each package exposes a single entry (`src/index.ts`); deep imports are not allowed.
- Tests sit beside the code: `foo.ts` / `foo.test.ts`. Shared test helpers live in `src/testing/`.
- Web uses `@/…` for app-internal imports.

## Commands

| Command                                    | What                                                    |
| ------------------------------------------ | ------------------------------------------------------- |
| `pnpm dev`                                 | Next dev server                                         |
| `pnpm build`                               | Production build                                        |
| `pnpm test` / `test:coverage`              | Vitest (unit + jsdom)                                   |
| `pnpm e2e`                                 | Playwright (set `PW_CHROMIUM_PATH` for a system Chrome) |
| `pnpm typecheck` / `lint` / `format:check` | Static checks                                           |
| `pnpm check`                               | format + lint + typecheck + test (CI gate)              |
