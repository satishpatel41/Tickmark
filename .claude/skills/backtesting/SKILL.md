---
name: backtesting
description: Build transparent historical strategy simulation with realistic costs, data constraints, metrics and reproducibility.
---
# Backtesting Skill

## MVP
- Bar-based strategy execution with explicit order and fill assumptions.
- Long/short positions, position sizing, stop/target and exit rules.
- Configurable brokerage, exchange fees, taxes, slippage and spread assumptions.
- Equity curve, drawdown, trade list, exposure, win/loss, expectancy and risk metrics.
- Date range, symbol and timeframe selection.
- Reproducible runs with versioned strategy, data and settings.

## Guardrails against misleading results
- No lookahead bias, survivorship bias or accidental future-data leakage.
- Define signal timing versus fill timing, intrabar ambiguity, gaps, partial fills and rejected orders.
- Show data coverage and assumptions prominently.
- Separate backtest, paper-trading and live-trading capabilities.
- Do not present results as forecasts or guarantees.

## Testing
Use deterministic fixture datasets, edge-case execution tests and regression tests. Compare outputs to independently calculated expected results.
