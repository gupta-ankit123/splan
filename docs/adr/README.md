# Architecture Decision Records

Each ADR captures one significant decision: its context, the choice, and the
consequences. Format: short, append-only. Supersede rather than rewrite.

| # | Title | Status |
| - | ----- | ------ |
| [0001](./0001-monorepo-pnpm-turbo.md) | Monorepo with pnpm + Turborepo | Accepted |
| [0002](./0002-modular-monolith.md) | Modular monolith, not microservices | Accepted |
| [0003](./0003-drizzle-postgres-schemas.md) | Drizzle ORM + Postgres schema per module | Accepted |
| [0004](./0004-bullmq-outbox.md) | BullMQ jobs + transactional outbox | Accepted |
| [0005](./0005-auth-devprovider.md) | Auth.js dev provider for MVP; Keycloak later | Accepted |
| [0006](./0006-ai-provider-abstraction.md) | AI provider abstraction with mock | Accepted |
| [0007](./0007-deterministic-scheduler.md) | Deterministic scheduler, not an LLM | Accepted |
| [0008](./0008-storage-local-fs.md) | Local-FS storage adapter for MVP; MinIO later | Accepted |

## Template

```md
# NNNN — Title
**Status:** Proposed | Accepted | Superseded by NNNN
**Date:** YYYY-MM-DD
## Context
## Decision
## Consequences
## Alternatives considered
```
