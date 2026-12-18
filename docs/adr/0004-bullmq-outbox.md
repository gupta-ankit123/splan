# 0004 — BullMQ jobs + transactional outbox
**Status:** Accepted
**Date:** 2026-12-19

## Context
Ingestion and analysis are slow and must not block requests. The PRD requires
background jobs that are "idempotent, retried with backoff, and never lose an
event (transactional outbox)" with 99% availability (NFR Reliability).

## Decision
Use **BullMQ over Redis** for the job queue (ingestion, analysis). Emit domain
events through a **transactional outbox**: events are written to
`platform.outbox` in the same DB transaction as the state change, then a relay
process publishes them to BullMQ and marks them dispatched.

## Consequences
- A crash between commit and enqueue loses nothing — the relay re-reads undispatched
  outbox rows.
- Jobs carry an idempotency key; a retry after partial success is a no-op.
- Retries use exponential backoff; dead-lettered jobs surface in metrics/alerts.
- Redis also serves as the cache store.

## Alternatives considered
- **Direct enqueue (no outbox):** simplest, but drops events on crash — fails the
  NFR.
- **Postgres-only queue (e.g. pg-boss):** removes Redis, but we already use Redis
  for cache and BullMQ's ergonomics/observability are strong.
- **Kafka:** overkill for MVP volume.
