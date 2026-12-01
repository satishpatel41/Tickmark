---
name: chart-engine
description: Design, build, and test a proprietary interactive chart engine with multi-symbol, multi-timeframe charts, drawing tools and indicators.
---
# Chart Engine Skill

## Scope
Implement an owned charting engine. Do not embed TradingView Charting Library or Lightweight Charts as the core renderer unless explicitly approved as a temporary prototype or license-compliant dependency.

## Requirements
- Candlestick, OHLC, line, area, baseline and volume charts.
- Pan, zoom, crosshair, autoscale, log scale, percent scale and session-aware time axis.
- Multi-timeframe data and symbol switching.
- Drawing objects: trendline, horizontal/vertical line, ray, channel, rectangle, text, fib retracement and measurement tools.
- Indicator overlays and separate panels; support configurable inputs and styling.
- Multi-chart grid layouts, synchronized crosshair, time range and symbol/timeframe controls.
- Persist chart layouts, drawings, indicator settings and workspace state.
- Keyboard accessibility and responsive design.

## Implementation rules
- Separate chart model, renderer, interaction controller, drawing layer, data adapter and layout manager.
- Establish a stable internal candle schema and handle missing bars, timezone and corporate-action adjustments.
- Use performant rendering (Canvas/WebGL where justified); profile before optimizing.
- Make chart state serializable and versioned.
- Test viewport math, time scales, rendering edge cases and interaction behavior.

## Definition of done
Document APIs, include automated tests, verify keyboard/mouse/touch interactions, and provide a demo workspace.
