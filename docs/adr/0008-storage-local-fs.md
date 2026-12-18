# 0008 — Local-FS storage adapter for MVP; MinIO later
**Status:** Accepted
**Date:** 2026-12-19

## Context
PDFs must be stored privately (FR-3.3, §10). PRD §12 names MinIO (S3-compatible).
Running MinIO locally is extra infra for the MVP core-loop work.

## Decision
Define a **`StorageProvider` interface** (`put`, `get`, `delete`, signed access)
in `core/shared`. Back it with a **local filesystem adapter** under
`STORAGE_DIR` for the MVP. Swap to a **MinIO/S3 adapter** later by configuration
(`STORAGE_DRIVER`).

## Consequences
- No extra container for MVP; uploads work immediately.
- Callers never touch the filesystem directly; the switch to MinIO/S3 is a config
  + one adapter, no caller changes.
- Local files are git-ignored and private to the process.

## Alternatives considered
- **MinIO now:** faithful to target, but unnecessary infra for MVP.
- **Store blobs in Postgres:** bloats the DB; rejected.
