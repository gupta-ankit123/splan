# 08 — Testing strategy

The PRD asks for "pure logic (scheduler, state machines, chunking) covered by
unit tests" and "module boundaries enforced in CI" (NFR Maintainability). That
shapes our pyramid.

## The pyramid

| Layer | Tool | What it covers | Where |
| ----- | ---- | -------------- | ----- |
| **Unit (most)** | Vitest | Pure functions: `planner.ts`, `cycle.ts`, `chunk.ts`, state-machine transitions, derivations (progress/streak), the AI mock | co-located `*.test.ts` |
| **Contract** | Vitest + Zod | Every AI output and API body parses/rejects as specified | `contracts` + `ai` |
| **Integration** | Vitest + ephemeral Postgres | Services against a real DB: dedupe, cycle rejection on write, regeneration preserves completed tasks | `core/**/*.int.test.ts` |
| **E2E (few)** | Playwright | The core loop: create path → add text resource → roadmap appears → plan → complete a task → progress updates | `apps/web/e2e` |

## Must-have tests mapped to acceptance criteria (PRD §8.10)

| Acceptance criterion | Test |
| -------------------- | ---- |
| 30-min captioned video → roadmap < 2 min (90%) | integration (mock timing) + manual perf check with real Claude |
| 5 h/week avail + 20 h tasks → ≥ 4 weeks, reports overflow if deadline earlier | `planner.test.ts` |
| Re-plan never changes completed tasks/notes | `scheduling.int.test.ts` |
| Prerequisite cycle cannot be saved; conflicting topics shown | `cycle.test.ts` + `analysis.int.test.ts` |
| Duplicate URL in same path rejected | `resources.int.test.ts` |
| Failed ingestion shows reason + paste fallback | `resources.int.test.ts` |
| Reorder persists across refresh + detects 2nd-tab conflict | `analysis.int.test.ts` (optimistic concurrency) + e2e |

## Boundary enforcement

An ESLint rule (`no-restricted-imports` / `eslint-plugin-boundaries`) forbids a
module from importing another module's internals or from joining across Postgres
schemas. Violations fail CI. This is how "module boundaries enforced in CI"
(NFR) is realised.

## Conventions

- Pure logic has **no I/O** so its tests need no DB and run in milliseconds.
- Integration tests spin up a disposable Postgres schema per test file and roll
  back, so they are isolated and parallel-safe.
- The AI **mock** is the default in all tests; real Claude is never called in
  CI.
- Target: pure logic ~100% branch coverage; services covered for every documented
  rule and every error `code`.

## CI (outline)

```
install → typecheck → lint (incl. boundaries) → unit → integration (ephemeral pg)
        → build → e2e (smoke) → dependency & image scan (NFR Security)
```
