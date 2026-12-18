# 01 — Architecture

## Style: modular monolith

StudyPath is a **modular monolith**. One codebase, deployed as a small number of
processes, organised internally by **domain module**. Modules communicate
through **public interfaces** and **events** — never by reaching into each
other's tables or internal functions. This gives us the delivery speed of a
monolith now, and the option to extract a module into its own service later
without rewriting its callers.

```
                         ┌───────────────────────────────────────┐
        Browser ───────▶ │  apps/web  (Next.js)                   │
                         │  • React UI (App Router)               │
                         │  • Route handlers = thin BFF           │
                         │    (auth, validate, call core)         │
                         └───────────────┬───────────────────────┘
                                         │ in-process calls
                                         ▼
                         ┌───────────────────────────────────────┐
                         │  packages/core  (domain modules)       │
                         │  paths · resources · analysis ·        │
                         │  scheduling · study · progress         │
                         └───┬───────────────┬───────────────┬────┘
                             │               │               │
                   ┌─────────▼───┐   ┌───────▼──────┐  ┌──────▼───────┐
                   │ packages/db │   │ packages/ai  │  │  job queue   │
                   │ (Drizzle +  │   │ (Claude +    │  │ (BullMQ over │
                   │  Postgres)  │   │  mock + cache)│  │   Redis)     │
                   └─────────────┘   └──────────────┘  └──────┬───────┘
                                                              │ consumes jobs
                         ┌────────────────────────────────────▼──────┐
                         │  apps/worker                               │
                         │  ingestion + analysis pipelines            │
                         │  (same core modules, different entrypoint) │
                         └────────────────────────────────────────────┘
```

## Processes

| Process | Package | Responsibility |
| ------- | ------- | -------------- |
| **Web** | `apps/web` | Serve the UI and a thin BFF (Backend-for-Frontend). Route handlers authenticate, validate input with Zod contracts, call `core`, and enqueue jobs. They contain **no business logic**. |
| **Worker** | `apps/worker` | Run background jobs: fetch resources, chunk text, call the AI pipeline, write results, emit events. Jobs are **idempotent** and retried with backoff. |

Both processes import the same `packages/core`. "Separate API and worker
processes sharing one codebase" (PRD §12) — here the API lives inside the
Next.js app as route handlers for the MVP; it can be split into a standalone
Fastify service later without touching `core`.

## Packages

| Package | Purpose | Depends on |
| ------- | ------- | ---------- |
| `@studypath/contracts` | Zod schemas + inferred TypeScript types for the HTTP wire **and** the AI I/O contracts. The shared vocabulary. | — |
| `@studypath/db` | Drizzle ORM schema (one Postgres schema per module), migrations, the pooled client, seed. | contracts |
| `@studypath/ai` | The AI provider abstraction: Claude client, deterministic mock, prompt registry with versions, output validation, content-hash cache. | contracts, db |
| `@studypath/core` | The domain. One folder per module (see below). Pure logic (scheduler, chunker, cycle detection) is framework-free and unit-tested. | contracts, db, ai |

## Domain modules (inside `core`)

Each module owns a slice of the product and a slice of the database (its own
Postgres schema). See [doc 04](./04-domain-modules.md) for interfaces.

| Module | Owns | Key responsibilities |
| ------ | ---- | -------------------- |
| `paths` | learning paths, availability | Create/list/update/pause/archive paths; dashboard data |
| `resources` | resources, chunks | Add resources; drive ingestion state machine; dedupe; SSRF-safe fetch |
| `analysis` | topics, prerequisites, topic-sources, analysis runs, outline cache | AI topic extraction; schema validation; roadmap tree; edits; cycle rejection |
| `scheduling` | plan runs, tasks | Deterministic schedule generation; feasibility; regeneration; manual moves |
| `study` | notes, task time | Study-screen data; autosave notes; heartbeat time tracking; complete/skip/rate |
| `progress` | (no tables — derived) | Compute progress %, streak, weekly minutes from tasks + task_time |

### Boundary rules (enforced — see [doc 08](./08-testing.md))

1. A module may import only its own folder, `shared/`, `contracts`, `db`, `ai`.
2. Cross-module references are **by ID**, resolved through the other module's
   published interface — never a direct table join across schemas.
3. Modules emit **domain events** (e.g. `resource.ingested`,
   `roadmap.generated`) onto an event bus; other modules subscribe. This keeps
   the dependency graph acyclic and lets the worker react to events.

## Request & job flow (the MVP core loop)

```
User adds a resource
  POST /api/paths/:id/resources
    web route handler → resources.addResource()
      → inserts Resource (status=pending)
      → enqueues `ingest-resource` job
      → returns 202 + resource id
  worker picks up `ingest-resource`
      → fetch (YouTube transcript / article / PDF / pasted text)      [status: fetching]
      → chunk into ResourceChunks                                     [status: extracting]
      → ai.analyseResource() → topics/prereqs/estimates (validated)   [status: analyzing]
      → analysis.saveExtraction()                                     [status: ready]
      → emit `resource.ingested`
  UI polls GET /api/resources/:id (live status, FR-3.5) or subscribes to SSE
User reviews roadmap, edits, then requests a plan
  POST /api/paths/:id/plan
    → scheduling.generatePlan()  (pure, deterministic)
      → returns schedule + feasibility report (FR-5.3)
Each day
  GET /api/today → study.todayTasks()  (overdue first, all paths)
  study screen → heartbeats, notes autosave, complete/skip/rate
  progress.summary() derives %, streak, minutes
```

## Technology choices

| Concern | MVP choice | PRD target | Why / ADR |
| ------- | ---------- | ---------- | --------- |
| Language | TypeScript end-to-end | same | One language, shared types |
| Frontend | Next.js (App Router) + React | same | — |
| API | Next.js route handlers (BFF) | standalone Node API | Fewer moving parts now; `core` is already standalone so splitting is cheap. [ADR-0002](./adr/0002-modular-monolith.md) |
| Jobs | BullMQ over Redis | Redis queues | Mature, typed, retries + backoff built in |
| DB | PostgreSQL 16 + pgvector | same | pgvector reserved for Phase-2 topic merging |
| ORM / migrations | Drizzle | (unspecified SQL migrations) | Type-safe, SQL-first, Postgres-schema aware. [ADR-0003](./adr/0003-drizzle-postgres-schemas.md) |
| Cache / queue store | Redis | same | — |
| AI | Claude (`@anthropic-ai/sdk`) + mock | Claude | Mock keeps dev/CI offline & free. [ADR-0006](./adr/0006-ai-provider-abstraction.md) |
| Auth | Auth.js dev provider | Keycloak (OIDC) | Keycloak is heavy for MVP; behind an interface. [ADR-0005](./adr/0005-auth-devprovider.md) |
| File storage | Local FS adapter | MinIO | Behind `StorageProvider`. [ADR-0008](./adr/0008-storage-local-fs.md) |
| Gateway | (dev: Next.js) | Caddy | Added at deploy time |
| Observability | structured logs now | OTel/Prometheus/Grafana/Loki/Tempo/GlitchTip | Phased in. [doc 10](./10-observability.md) |

Everything paid is the Claude API. Everything else is free/OSS (G5).

## Reliability & events

- **Transactional outbox** (PRD NFR): domain events are written to an `outbox`
  table in the same transaction as the state change, then relayed to the queue
  by a dispatcher. No event is lost if the process dies between commit and
  enqueue. (MVP: the outbox table + a simple relay; see [doc 02](./02-data-model.md).)
- **Idempotent jobs:** every job is keyed so a retry is a no-op if already done.
- **Deterministic scheduler:** planning is pure code, so a plan is explainable
  and reproducible from its inputs (PRD §8.5).

## Why not microservices / serverless?

A one-to-two-developer team (PRD §18) ships fastest in a monolith. The module
boundaries give us 90% of the decoupling benefit at 10% of the operational
cost, and the event bus + ID-only references mean any single module can be
lifted into its own service when load or org structure demands it.
