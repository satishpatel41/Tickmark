---
name: screener
description: Create an extensible stock, index and derivatives screener with filters, saved scans and alertable results.
---
# Screener Skill

## Requirements
- Filter across instrument universe, price, volume, change, market cap, fundamentals and indicator values.
- AND/OR groups and reusable condition blocks.
- Intraday and end-of-day scan modes where data entitlements allow.
- Saved screens, result columns, sorting, pagination and export controls.
- Results show timestamp, data freshness and source/entitlement context.
- Support custom indicator/script-based filters once scripting runtime is available.

## Design
Use a typed filter AST and validated query plan. Avoid exposing raw SQL. Enforce resource budgets, pagination, caching and authorization. Explain filter semantics and null handling.

## Testing
Test filter combinations, boundary conditions, stale data, performance and permissions.
