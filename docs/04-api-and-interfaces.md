# APIs and module interfaces

## 1. In-process interfaces (implemented in M1)

### `@tickmark/market-data` — `MarketDataProvider` (the data boundary)

```ts
interface MarketDataProvider {
  listInstruments(): Promise<Instrument[]>;
  getInstrument(id: string): Promise<Instrument | null>;
  searchInstruments(query: string, limit?: number): Promise<Instrument[]>;
  getBars(req: { instrumentId; timeframe; count; before? }): Promise<BarsResult>;
}
interface BarsResult {
  bars: Bar[];
  source: string;
  synthetic: boolean;
  asOf: number;
  stale: boolean;
  staleReason?: string;
  issues: BarIssue[];
}
```

Contract guarantees: bars ascending, UTC open-time, completed-or-in-progress semantics documented per adapter, issues reported not repaired, `synthetic` true only for generated data. Also exports: IST calendar (`createCalendar`, `sessionStatus`), `aggregateBars`, `validateBars`, `evaluateStaleness`.

### `@tickmark/chart-engine` — `Chart`

```ts
new Chart(container, options?)
chart.setData(bars, { resetView? })        chart.setOptions(patch)
chart.getViewState(): ChartViewState       chart.setViewState(unknown): boolean   // versioned, validated
chart.panBy / zoomAt / scrollByBars / showLast / fitContent / scrollToStart / scrollToEnd
chart.pointerMove / pointerLeave / moveCrosshairBy / setCrosshairIndex
chart.on('crosshair' | 'viewchange', handler): () => void
chart.renderNow()  chart.resize()  chart.destroy()
```

The engine knows nothing about instruments or exchanges: it takes `Bar[]`, a tick size, a UTC offset and a timeframe (for label style).

### `@tickmark/domain` — persisted state

`WorkspaceState` v1 and `ChartViewState` v1 zod schemas; `parseWorkspaceState(raw)` never throws and falls back to defaults.

## 2. HTTP / WebSocket API (design for M3, `/api/v1`)

Conventions: JSON; zod-validated request/response shared from `@tickmark/domain`; errors `{ error: { code, message, details? } }`; cursor pagination; ETag on bars; every response carries `x-data-source`; rate limits per user; entitlement check on every data route (`403 ENTITLEMENT_REQUIRED` → UI entitlement state).

| Method & path                                                             | Purpose                                                             | Notes                                                         |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- |
| `GET /instruments?q=&segment=&limit=`                                     | search / list                                                       | maps to `searchInstruments`                                   |
| `GET /instruments/{id}`                                                   | one instrument                                                      |                                                               |
| `GET /bars?instrument=&tf=&count=&before=`                                | history                                                             | returns `BarsResult` shape; `before` = cursor for paging back |
| `GET /calendar?exchange=&from=&to=`                                       | trading days & sessions                                             |                                                               |
| `GET /corporate-actions?instrument=`                                      | splits/bonus/dividends                                              | adjustment applied client or server by `adjusted=true`        |
| `GET/PUT /workspaces/{name}`                                              | persisted workspace                                                 | body validated by `WorkspaceStateSchema` (version-negotiated) |
| `GET/PUT /watchlists/{id}`                                                | watchlists                                                          |                                                               |
| `GET/POST/PUT/DELETE /drawings`                                           | drawings per instrument (M2)                                        | anchors in (ts, price)                                        |
| `POST /scripts/compile` (M5), `POST /backtests` (M9), `POST /alerts` (M7) | later                                                               |                                                               |
| `WS /stream`                                                              | `subscribe{instrument,tf}` → `bar_update`, `quote`, `status{stale}` | resume with last seq; heartbeat drives stale badge            |

Error codes used by UI states: `UNKNOWN_INSTRUMENT` (404), `ENTITLEMENT_REQUIRED` (403), `RATE_LIMITED` (429), `UPSTREAM_STALE` (200 + `stale:true`, not an error).

## 3. Future module contracts (shape fixed now, built later)

- **Indicators (`packages/indicators`, M2):** `compute(bars: readonly Bar[], inputs): { series: Series[]; pane: 'overlay'|'separate' }` — pure, deterministic, no I/O.
- **Drawings (engine, M2):** `Drawing { id, kind, anchors: {t:number, price:number}[], style, version }`; engine owns hit-testing/rendering, host owns persistence.
- **Scripting (M5):** source → AST → typed IR → executed in a sandboxed worker with step/memory limits; emits the same `Series` contract as indicators.
