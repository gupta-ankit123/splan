# 09 — Security & privacy

Maps the PRD's Security and Privacy NFRs to concrete controls.

## Authentication & identity

- MVP: Auth.js session behind an `AuthProvider` interface; dev provider locally.
  Production target: Keycloak/OIDC (managed IdP) — [ADR-0005](./adr/0005-auth-devprovider.md).
- Sessions are httpOnly, SameSite=Lax cookies; `AUTH_SECRET` from env, never in
  code.

## Per-user data isolation (the central rule)

- **Every** user-owned row carries `user_id`; **every** query filters by it.
- Service functions take `userId` as their first argument and run through a
  `withUser` guard; a row fetched for a different user raises `ForbiddenError`
  (→ `403`). There is no code path that returns another user's data.
- Integration tests assert isolation per module.

## URL fetching — SSRF defence (FR-3.8)

The resource fetcher is the main attack surface. Controls, all in the
`resources` fetch adapter:

- **Block private/link-local/loopback ranges** (10/8, 172.16/12, 192.168/16,
  127/8, 169.254/16, `::1`, fc00::/7, metadata IP `169.254.169.254`) — resolve
  the host first and check every resolved IP.
- **Scheme allowlist:** `http`/`https` only.
- **Redirect cap** and re-validation of each hop's resolved IP (no redirect to a
  private address).
- **Timeouts** (`FETCH_TIMEOUT_MS`) and a **response size cap**.
- **Content-type checks** for PDFs; **size cap** (`MAX_UPLOAD_BYTES`, FR-3.3).
- **Rate limits** per user and per host.

## Uploads

- Type sniffed by content, not just extension; size-capped; stored via the
  `StorageProvider` (local FS now, MinIO later), private to the uploader.
- Never executed, never served from a path the user controls.

## Secrets

- All secrets from environment (`.env` locally, a secrets manager in prod).
- `.env` is git-ignored; `.env.example` documents the shape with safe defaults.
- Dependency and image scanning run in CI (NFR Security).

## Privacy & data lifecycle

- **Minimise:** we store only what the plan needs. Extracted source text
  (`resource_chunks`) is **analysis input only** and purged on a retention
  schedule (default 30 days post-`ready`).
- **Export & delete (FR-1.3):** a per-user cascade across every schema keyed by
  `user_id` produces an export bundle and/or erases the account.
- **Analytics carry no source content** (PRD §14) — only event names + IDs +
  enums (e.g. difficulty rating).
- **LLM data handling disclosed:** the provider (Anthropic) and its data policy
  are surfaced in-product.

## Content & copyright (PRD §10)

- YouTube shown only via the official embedded player; never downloaded/re-hosted.
- Articles linked, not mirrored; we show our own short summaries + a prominent
  link to the original.
- Uploaded files private to the uploader.
- A takedown process and retention purge mitigate copyright risk (PRD §15).

## AI trust controls

- Outputs schema-validated before persistence (FR-4.2); never store invalid output.
- Outputs labelled `ai_generated`, always editable, regenerable.
- Every output records model + prompt version (traceable, reproducible).
