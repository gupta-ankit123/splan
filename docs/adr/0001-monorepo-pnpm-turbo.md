# 0001 — Monorepo with pnpm + Turborepo
**Status:** Accepted
**Date:** 2026-12-19

## Context
TypeScript end-to-end (PRD §12) across a Next.js frontend, a worker, and shared
domain/DB/AI code. We want shared types with zero drift, one install, and fast
incremental builds for a 1–2 developer team.

## Decision
A single repository using **pnpm workspaces** (`apps/*`, `packages/*`) with
**Turborepo** for task orchestration and caching.

## Consequences
- Contracts/types are shared by import, not published packages — no versioning
  friction during MVP.
- One `pnpm install`; Turbo caches `build`/`test`/`typecheck`.
- A change to a `package` rebuilds only dependents.
- CI is one pipeline.

## Alternatives considered
- **Polyrepo:** version/publish overhead, type drift. Rejected for MVP scale.
- **npm/yarn workspaces:** fine, but pnpm's disk use and strictness are better;
  corepack ships it with Node.
- **Nx:** heavier than needed now.
