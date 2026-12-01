---
name: scripting-language
description: Design a safe, Pine-Script-inspired proprietary language for user indicators and strategies without copying Pine Script syntax or implementation.
---
# Scripting Language Skill

## Goal
Offer a readable scripting facility inspired by the user experience of chart scripting, with original syntax, semantics and documentation. Do not copy proprietary language code, documentation, branding or exact syntax.

## MVP language features
- Variables, typed or inferred values, arithmetic, comparisons and boolean expressions.
- Series values, history references and built-in OHLCV fields.
- Functions, conditionals and bounded loops (or omit loops in MVP).
- Indicator declarations, plot outputs, labels, shapes and alerts.
- Strategy declarations and simulated orders in a later phase.
- Built-ins for common indicators, timeframes and instrument metadata.

## Runtime safety
- Parse into an AST; never execute user scripts as arbitrary server JavaScript.
- Sandboxed interpreter, CPU/memory limits, execution quotas and timeouts.
- No unrestricted filesystem, network, environment variables or secrets.
- Version grammar, runtime and APIs.
- Provide diagnostics, syntax highlighting, autocomplete, documentation and examples.

## Workflow
Define grammar and semantics first, write parser tests, interpreter tests, runtime limits and examples. Explicitly document repainting, lookahead, historical/live differences and data availability.
