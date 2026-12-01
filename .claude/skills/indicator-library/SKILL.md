---
name: indicator-library
description: Implement a deterministic, extensible technical-indicator library and custom indicator interface.
---
# Indicator Library Skill

## Requirements
- Implement common indicators: SMA, EMA, WMA, VWAP, RSI, MACD, ATR, Bollinger Bands, stochastic, ADX, Supertrend and volume indicators.
- Support parameter configuration, plot styles, overlay/panel metadata, output series and warm-up periods.
- Build custom indicators on a documented, versioned API.
- Deterministic outputs for identical input data and settings.
- Clearly define missing values, warm-up behavior, precision and session handling.

## Engineering
- Pure functions where possible; avoid coupling calculations to UI.
- Use shared calculation primitives and incremental updates.
- Include reference fixtures and comparison tests for known calculations.
- Add performance tests for long histories and live incremental updates.
- Keep indicator metadata separate from calculation implementations.
