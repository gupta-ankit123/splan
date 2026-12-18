# 0002 — Modular monolith, not microservices
**Status:** Accepted
**Date:** 2026-12-19

## Context
The PRD (§12) prescribes a modular monolith "organised by domain with feature
slices … modules communicate through public interfaces and events, so a module
can be extracted later." Team size is 1–2 (§18).

## Decision
Build one deployable codebase with hard **module boundaries** inside
`packages/core`. Modules expose a public interface (`index.ts`), reference each
other **by ID**, and communicate change via **events**. The HTTP API is Next.js
route handlers (a thin BFF) for the MVP rather than a separate service.

## Consequences
- Fastest path to the core loop; no network hops or distributed transactions.
- Boundaries enforced in CI (ESLint import rules + no cross-schema joins), so the
  decoupling is real, not aspirational.
- Any module can later be lifted into its own service (it already has an
  interface, ID-only refs, and events).
- The API can be split from Next.js into a standalone Node/Fastify service with
  no change to `core`.

## Alternatives considered
- **Microservices now:** operational cost unjustified at this scale; premature.
- **Unstructured monolith:** fast today, unextractable tomorrow — rejected.
