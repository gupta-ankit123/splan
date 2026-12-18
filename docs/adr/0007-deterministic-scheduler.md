# 0007 — Deterministic scheduler, not an LLM
**Status:** Accepted
**Date:** 2026-12-19

## Context
PRD §8.5: "The scheduler is deterministic code, not an LLM, so plans are
explainable and repeatable." Scheduling must respect prerequisites,
availability, session length and start date, and produce a feasibility report.

## Decision
Implement the scheduler as a **pure TypeScript function** (`planner.ts`) with no
I/O: topological sort by prerequisites (tie-broken by roadmap order) → split
topics into session-sized tasks → greedy forward day-fill against weekday
availability → feasibility against the deadline (overflow minutes + extend/trim/
add options).

## Consequences
- Same inputs → same plan; explainable ("why Tuesday?") and reproducible.
- No per-plan LLM cost.
- Exhaustively unit-testable; the §8.10 acceptance criteria become unit tests.
- Algorithm can be swapped behind the pure boundary without touching callers.
- Phase-2 `paceFactor` and adaptive re-plan hook cleanly into the same function.

## Alternatives considered
- **LLM-generated schedules:** opaque, non-reproducible, costly — rejected by PRD.
- **ILP/constraint optimiser:** overkill and less explainable for MVP.
