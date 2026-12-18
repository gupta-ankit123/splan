# 0005 — Auth.js dev provider for MVP; Keycloak/OIDC later
**Status:** Accepted
**Date:** 2026-12-19

## Context
FR-1.1 wants email or OIDC sign-in; PRD §12 names Keycloak. But §16 explicitly
allows the IdP to be "replaced by a managed service if operations become a
burden," and running Keycloak is heavy for the MVP core-loop work.

## Decision
Introduce an **`AuthProvider` interface** in `core/shared`. Back it in the MVP
with **Auth.js (NextAuth)** using a dev credentials/email provider. Keep the
session → `userId` resolution identical to what an OIDC provider will yield, so
swapping to **Keycloak/OIDC** (or a managed IdP) is a provider change, not a
refactor.

## Consequences
- Unblocks all authenticated flows immediately, offline, with no extra infra.
- The rest of the system only ever sees a `userId`; it never knows which provider
  issued it.
- OIDC is deferred (marked ⏸ in traceability), not designed away.

## Deviation from PRD
This is a deliberate MVP deviation from "Keycloak" to "Auth.js dev provider,"
permitted by PRD §16. Tracked in [doc 11](../11-roadmap-traceability.md) under FR-1.1.

## Alternatives considered
- **Keycloak now:** correct long-term, but slows the MVP; adds an ops surface.
- **Roll our own auth:** security risk; never.
