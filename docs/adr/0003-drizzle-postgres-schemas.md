# 0003 — Drizzle ORM + a Postgres schema per module
**Status:** Accepted
**Date:** 2026-12-19

## Context
The PRD data model (§13) states "each module owns its tables in its own database
schema; references across modules are by ID." We need type-safe queries,
SQL-first migrations, and `pgvector` for Phase-2 topic merging.

## Decision
Use **Drizzle ORM**. Each domain module maps to a **Postgres schema**
(`paths`, `resources`, `analysis`, `scheduling`, `study`, `platform`) via
Drizzle's `pgSchema`. Migrations are generated with `drizzle-kit` and committed.
No foreign keys cross a schema boundary; cross-module refs are plain ID columns.

## Consequences
- Ownership is physically visible; a module's tables are namespaced.
- Cross-schema joins are intentionally awkward, nudging callers through module
  interfaces (boundary enforcement).
- Type-safe queries inferred from the schema; no ORM-entity/DB drift.
- `pgvector` enabled from day one via the `pgvector/pgvector` image.

## Consequences to watch
- Cross-module read models (e.g. dashboard) assemble data via multiple module
  calls rather than one big join. Acceptable; cache if it becomes hot.

## Alternatives considered
- **Prisma:** less SQL control, multi-schema story weaker historically.
- **Raw SQL + a query builder:** loses inferred types.
- **One shared schema:** blurs ownership; rejected per PRD.
