# UX specification — charting workspace (M1)

Direction: professional, restrained, data-dense, readable. Original visual language — no TradingView layout details, iconography or trade dress. Light/dark/auto themes; up/down colours paired with signs (+/−) so colour is never the only cue.

## Layout

```
┌ Top bar: Symbol ⌘K · ☆ │ 1m 5m 15m 30m 1h 1D │ Chart type │ Lin Log % │ Volume │ Latest Reset ··· Theme Watchlist ┐
├ Tools ┬ Chart pane (legend, badges, canvas, volume pane, axes)                                  ┬ Watchlist ┤
├ Status bar: data source · bars · last bar IST · stale/issues ····················· session · IST clock ────────────┘
```

Tablet/phone: watchlist becomes an overlay (starts closed ≤900 px); drawing toolbar hidden ≤640 px (M2 will provide a mobile tool sheet); top bar scrolls horizontally rather than hiding controls.

## States (product-ux requirement)

| State              | Behaviour                                                          |
| ------------------ | ------------------------------------------------------------------ |
| Loading            | spinner overlay with symbol name; announced via live region        |
| Empty              | "No data for X" with explanation                                   |
| Error              | alert overlay + **Retry**                                          |
| Stale              | amber "Stale data" badge (reason on hover) + status-bar reason     |
| Synthetic          | persistent "Synthetic demo data" badge (never hidden)              |
| Data issues        | count in status bar                                                |
| Entitlement denied | designed for M3 (`ENTITLEMENT_REQUIRED`)                           |
| Market closed      | status bar: closed (weekend / before open / after close / holiday) |

## Interaction & shortcuts

| Input                          | Action                                     |
| ------------------------------ | ------------------------------------------ |
| Drag                           | pan                                        | Wheel / pinch   | zoom at pointer |
| Shift+wheel / horizontal wheel | pan                                        | Double-click    | reset zoom      |
| ← → (⇧ ×10)                    | pan                                        | + −             | zoom            |
| Alt+← → (⇧ ×10)                | move crosshair bar by bar (legend follows) | Home / End      | oldest / latest |
| Esc                            | hide crosshair / close palette             | Ctrl/⌘+K or `/` | symbol search   |

## Accessibility

Canvas is focusable (`role="application"`, `aria-roledescription="interactive chart"`, label + description with bar count and last close); all toolbar buttons have names and `aria-pressed`; palette uses the combobox/listbox pattern; loading/errors use `role=status/alert`; focus returns to the invoker when the palette closes; reduced-motion respected.

## Not yet designed (later milestones)

Drawing property panel, indicator dialog, multi-chart grid chrome, script editor, screener, alerts, options chain.
