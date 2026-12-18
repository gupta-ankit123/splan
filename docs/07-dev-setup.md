# 07 — Developer setup

## Prerequisites

| Tool | Version | Notes |
| ---- | ------- | ----- |
| Node | ≥ 20.9 (24.x fine) | |
| pnpm | 9.15 | `corepack enable && corepack prepare pnpm@9.15.0 --activate` |
| Docker + Compose | any recent | For Postgres + Redis |

No Claude API key is required — the AI layer uses a deterministic mock when
`ANTHROPIC_API_KEY` is empty.

## First run

```bash
pnpm install                       # install workspace deps
cp .env.example .env               # defaults work as-is
pnpm infra:up                      # start Postgres (pgvector) + Redis
pnpm db:migrate                    # create schema
pnpm db:seed                       # demo user + a sample path with a resource
pnpm dev                           # web (:3000) + worker, via Turborepo
```

Open <http://localhost:3000>. The seed signs you in as the demo user in dev.

## Everyday commands

| Command | What |
| ------- | ---- |
| `pnpm dev` | Run web + worker with hot reload |
| `pnpm --filter @studypath/web dev` | Just the web app |
| `pnpm --filter @studypath/worker dev` | Just the worker |
| `pnpm test` | Unit tests across the workspace |
| `pnpm typecheck` | Project-wide TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm db:generate` | Generate a migration from schema changes (Drizzle) |
| `pnpm db:migrate` | Apply migrations |
| `pnpm infra:down` | Stop datastores (add `-v` to wipe volumes) |

## Running against real Claude

Set `ANTHROPIC_API_KEY` in `.env` (and optionally `AI_PROVIDER=claude` to force
it). Model ids are configurable via `AI_MODEL_*`. Watch `analysis_runs` for
token/cost accounting.

## Project layout recap

```
apps/web      Next.js UI + BFF route handlers
apps/worker   BullMQ worker (ingestion + analysis)
packages/*    contracts · db · ai · core
docs/         this bible
```

## Troubleshooting

| Symptom | Fix |
| ------- | --- |
| `ECONNREFUSED :5432` | `pnpm infra:up`; wait for healthcheck |
| Migrations fail on `vector` type | Ensure the `pgvector/pgvector` image is used (it is, in compose) |
| Worker idle, resources stuck `pending` | Check `REDIS_URL`; is the worker process running? |
| AI output "validation failed" with mock | Mock is deterministic; a schema change may need the mock updated |
