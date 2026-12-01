# ADR-0006: UTC epoch milliseconds internally, IST at the edges

- Status: accepted · Date: 2026-12-01

## Context

`market-data` skill: store UTC, display Asia/Kolkata. IST is UTC+05:30 with no DST, but session logic (09:15 anchor, date keys) is easy to get wrong near midnight UTC.

## Decision

All bars/quotes use epoch-ms UTC. A small calendar module converts to IST **date keys** (`YYYY-MM-DD`) via a fixed +330 min offset and computes session open/close. Intraday buckets anchor to the 09:15 IST open (1h → 09:15, 10:15 … 15:15 partial stub). Holidays are injected from the exchange calendar, never hardcoded.

## Consequences

- Pure integer math, trivially testable (tests cover the 18:30 UTC rollover and 03:45–10:00 UTC session).
  − A fixed offset would be wrong for other exchanges; calendars/sessions are parameters so adding one is additive.
