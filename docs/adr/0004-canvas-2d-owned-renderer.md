# ADR-0004: Owned Canvas 2D renderer (no third-party chart library)

- Status: accepted · Date: 2026-12-01

## Context

`chart-engine` skill requires an owned engine and forbids embedding TradingView/Lightweight Charts as the core.

## Decision

Render with Canvas 2D: `renderFrame(ctx, frame)` is a pure function of a `RenderFrame` (layout, scales, visible slice, theme, crosshair). Draw only the visible index range; snap strokes to device pixels; schedule via `requestAnimationFrame`. Interaction is a separate controller.

## Consequences

- Pure renderer is testable with a recording context (no GPU/browser needed).
- Full control for drawings/indicators/panes.
  − Canvas 2D may bottleneck with many overlays or very dense data. **Profile before optimising**; the `renderFrame` seam allows a WebGL/OffscreenCanvas backend without changing `Chart`.
  − We own text layout/a11y (mitigated: DOM legend, ARIA on canvas, keyboard parity).
