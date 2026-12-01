# Coding standards & testing

## Language & tooling

- TypeScript `strict` + `noUncheckedIndexedAccess`, `verbatimModuleSyntax` (use `import type`). No `any` without a comment.
- ESLint (typescript-eslint + react-hooks v7 rules), Prettier (`singleQuote`, width 100). `pnpm check` must pass before merge.
- Pure logic lives in framework-free packages; React components stay thin. No `console.log` (warn/error only).

## Design rules

1. **Parse at the boundary** — all persisted/network data goes through zod schemas; never trust `JSON.parse` output.
2. **Versioned state** — add a schema version + migration; never edit a shipped shape in place.
3. **Time** — epoch-ms UTC internally; format in IST only at the display edge; never use local-timezone `Date` getters.
4. **Never fabricate or silently repair data** — report via `issues` / `stale`.
5. **Pure over stateful** — scales, layout, aggregation and rendering are pure functions of their inputs, so they are cheap to test.
6. **Accessibility** — every interactive control has an accessible name; canvas is focusable with keyboard equivalents for all pointer actions; colour is never the only signal (labels/signs accompany up/down colours).
7. **React effects** synchronise with external systems only; derive state instead of setting it in effects (enforced by lint).

## Test pyramid

| Level           | Tool                                                                   | What                                                                                     | Where                               |
| --------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------- |
| Unit            | Vitest (node)                                                          | calendar, aggregation, validation, staleness, scales, formatters, reducers, schemas      | `*.test.ts` beside code             |
| Component / DOM | Vitest + jsdom, recording canvas context                               | renderer output, interaction (pointer, wheel, pinch, keyboard), view-state round-trip    | `chart.test.ts`, `renderer.test.ts` |
| End-to-end      | Playwright                                                             | load, timeframe switch, palette, persistence, corrupt-state recovery, pan, theme, mobile | `e2e/*.spec.ts`                     |
| Visual          | Playwright screenshots (manual review in M1; baseline diffing from M2) | desktop light/dark, mobile                                                               | `e2e/shots/`                        |
| Contract (M3)   | shared zod schemas                                                     | client ↔ server                                                                          | —                                   |

Guidelines: every bug found gets a regression test first; test names state behaviour; fixtures are deterministic (seeded PRNG, injected clock — never `Date.now()` in logic under test).

## Definition of done (per change)

Code + tests + docs/ADR if a decision changed + `pnpm check` and `pnpm e2e` green + UI states (loading/empty/error/stale) considered + a11y checked for new controls.

## Security & quality gates (from `qa-security`, phased in)

Dependency audit in CI (M3), secret scanning (M3), input validation at every API route, rate limiting + audit events (M3), CSP headers (M3), performance budget checks (M2).
