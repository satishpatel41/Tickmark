# Indian Charting Platform - Agent Skills

These skills are modular guidance files for Claude Code or another coding agent.

## Install/use
Copy the folders into your project's `.claude/skills/` directory (Claude Code recognizes skill folders containing `SKILL.md`). Then ask the agent to use the relevant skill(s) for the task.

## Included skills
- platform-architect
- chart-engine
- market-data
- indicator-library
- scripting-language
- screener
- alerts
- backtesting
- fundamentals
- derivatives
- product-ux
- qa-security

## Suggested initial prompt
Read `platform-architect`, `product-ux`, `market-data`, and `chart-engine` skills. Create the project architecture, MVP scope, monorepo structure, domain model, API contracts, milestone plan, and initial chart workspace shell. Do not implement the whole system in one pass. Produce ADRs for major choices and add tests for each vertical slice.

## Important
Use licensed market-data sources and verify provider terms, data coverage and redistribution rights before production. The skills do not grant data licenses or guarantee regulatory compliance.
