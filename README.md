# StudyPath

> Turn the scattered resources you learn from into one organised, adaptive study plan.

StudyPath lets a learner add YouTube videos, articles, PDFs, course syllabi or
pasted text, state a goal, a deadline and the time they have, and receive an
editable roadmap and a day-by-day schedule built from their **own** materials.
They study inside the app — embedded videos, notes, progress tracking — and the
plan re-balances when life gets in the way.

This repository is a **modular monolith** built with TypeScript end to end. The
Claude API is the only intentionally paid dependency; everything else is free
and open source.

---

## 📖 Documentation (the project bible)

**All design, rationale and operating knowledge lives in [`docs/`](./docs/).**
Start at **[docs/README.md](./docs/README.md)**. Highlights:

| Doc | What it covers |
| --- | --- |
| [00 Overview](./docs/00-overview.md) | Product summary, scope, phases |
| [01 Architecture](./docs/01-architecture.md) | Modular monolith, processes, module map |
| [02 Data model](./docs/02-data-model.md) | Entities, per-module schemas, derived data |
| [03 API](./docs/03-api.md) | Endpoints, contracts, errors |
| [04 Domain modules](./docs/04-domain-modules.md) | Each module's responsibility & interface |
| [05 AI pipeline](./docs/05-ai-pipeline.md) | Ingestion → extraction → validation → cache |
| [06 Scheduler](./docs/06-scheduler.md) | The deterministic planning algorithm |
| [07 Dev setup](./docs/07-dev-setup.md) | Run it locally |
| [11 Traceability](./docs/11-roadmap-traceability.md) | Every PRD requirement → status |
| [ADRs](./docs/adr/) | Why key decisions were made |

## 🚀 Quick start

```bash
# 1. Install toolchain deps (Node >= 20.9, pnpm via corepack)
corepack enable && corepack prepare pnpm@9.15.0 --activate

# 2. Install workspace deps
pnpm install

# 3. Start datastores (Postgres + pgvector, Redis)
pnpm infra:up

# 4. Configure env
cp .env.example .env     # defaults work out of the box; no Claude key needed

# 5. Create the schema and seed a demo user + path
pnpm db:migrate && pnpm db:seed

# 6. Run everything (web + worker)
pnpm dev
```

Then open <http://localhost:3000>. Full details in [docs/07-dev-setup.md](./docs/07-dev-setup.md).

## 🗂 Repository layout

```
apps/
  web/           Next.js app — UI + thin BFF route handlers
  worker/        Background jobs (ingestion, analysis) via BullMQ
packages/
  contracts/     Zod schemas + shared types (the wire + AI contracts)
  db/            Drizzle schema, migrations, client (Postgres schemas per module)
  ai/            Claude client, prompt versioning, schema validation, caching
  core/          Domain modules: paths, resources, analysis, scheduling, study, progress
docs/            The project bible
```

## 🧪 Status

MVP (Phase 1 / P0) is under active construction. See
[docs/11-roadmap-traceability.md](./docs/11-roadmap-traceability.md) for the
live requirement-by-requirement status.

## 📝 License

TBD — see [open questions](./docs/00-overview.md#open-questions).
