# 03 — API

The API is a thin **Backend-for-Frontend** exposed as Next.js route handlers
under `apps/web/app/api/`. Handlers do four things and nothing else:

1. **Authenticate** — resolve the session user (`AuthProvider`).
2. **Validate** — parse the request with a Zod contract from `@studypath/contracts`.
3. **Delegate** — call one `core` module function (passing `userId`).
4. **Shape** — map the result (or a typed error) to an HTTP response.

No business logic lives in a handler. If you are tempted to branch on domain
state in a route, move it into `core`.

## Conventions

- **Base:** `/api`. JSON in, JSON out. `Content-Type: application/json`.
- **Auth:** session cookie (Auth.js). Every handler calls `requireUser()`.
- **IDs** are UUIDv7 strings.
- **Errors** use a single envelope and stable `code`s:

  ```json
  { "error": { "code": "VALIDATION_FAILED", "message": "…", "details": { } } }
  ```

  | HTTP | code | When |
  | ---- | ---- | ---- |
  | 400 | `VALIDATION_FAILED` | Zod rejected the body/params |
  | 401 | `UNAUTHENTICATED` | No/invalid session |
  | 403 | `FORBIDDEN` | Row not owned by the user |
  | 404 | `NOT_FOUND` | No such resource |
  | 409 | `CONFLICT` | e.g. duplicate resource (FR-3.7), stale edit (optimistic concurrency), prerequisite cycle (FR-4.6) |
  | 422 | `UNPROCESSABLE` | Valid shape, impossible domain request |
  | 429 | `RATE_LIMITED` | Fetch/analysis limits (FR-3.8) |
  | 500 | `INTERNAL` | Unexpected |

- **Optimistic concurrency:** mutable rows carry `updated_at`; edit requests send
  the version they read; a mismatch is `409 CONFLICT` (acceptance criterion:
  reorder from a second tab is detected, not silently overwritten).
- **Long work is async:** adding a resource returns `202` + the resource id; the
  client polls `GET /api/resources/:id` or subscribes to the SSE status stream.

## Endpoints (MVP / P0)

### Auth & account
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/me` | Current user + timezone | 1.1, 1.2 |
| `POST` | `/api/auth/*` | Auth.js routes (sign in/out) | 1.1 |

### Paths
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/paths` | Dashboard: all paths + derived progress + next task | 2.3 |
| `POST` | `/api/paths` | Create a path | 2.1 |
| `GET` | `/api/paths/:id` | Path detail | 2.1 |
| `PATCH` | `/api/paths/:id` | Update fields / pause / resume / archive | 2.1, 2.4 |
| `PUT` | `/api/paths/:id/availability` | Set per-weekday minutes | 2.2 |

### Resources
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/paths/:id/resources` | List resources + live status | 3.5 |
| `POST` | `/api/paths/:id/resources` | Add (youtube/article/pdf/text) → `202` + enqueues ingest | 3.1–3.4 |
| `GET` | `/api/resources/:id` | One resource + status + failure reason | 3.5, 3.6 |
| `GET` | `/api/resources/:id/stream` | SSE live status updates | 3.5 |
| `POST` | `/api/resources/:id/fallback` | Manual paste fallback on failure | 3.6 |
| `DELETE` | `/api/resources/:id` | Remove a resource | — |

### Roadmap (analysis)
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/paths/:id/roadmap` | Topic tree + sources + overlap/gap notes | 4.4 |
| `PATCH` | `/api/topics/:id` | Rename / mark known / skip / change parent | 4.5 |
| `POST` | `/api/topics` | Add a topic | 4.5 |
| `DELETE` | `/api/topics/:id` | Delete a topic | 4.5 |
| `POST` | `/api/paths/:id/topics/reorder` | Persist drag order (fractional index) | 4.5 |
| `PUT` | `/api/topics/:id/prerequisites` | Set prerequisites (cycle → `409`) | 4.6 |
| `POST` | `/api/topics/:id/regenerate` | Re-run AI for a subtree | 4.7 |

### Scheduling
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `POST` | `/api/paths/:id/plan` | Generate schedule → tasks + feasibility report | 5.1–5.3 |
| `GET` | `/api/paths/:id/plan` | Latest plan run + feasibility | 5.3 |
| `POST` | `/api/paths/:id/plan/regenerate` | Re-plan `scheduled` tasks only | 5.4 |
| `PATCH` | `/api/tasks/:id/move` | Move a task to another date | 5.5 |

### Study & Today
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/today` | Tasks due across all paths, overdue first | 6.1 |
| `GET` | `/api/tasks/:id/study` | Study payload: embed info, note, source refs | 6.2 |
| `PUT` | `/api/topics/:id/note` | Autosave note (debounced) | 6.3 |
| `POST` | `/api/tasks/:id/heartbeat` | `+seconds` of tracked time | 6.4 |
| `POST` | `/api/tasks/:id/complete` | Complete + difficulty rating | 6.5 |
| `POST` | `/api/tasks/:id/skip` | Skip | 6.5 |
| `POST` | `/api/tasks/:id/reopen` | Reopen a completed task | 6.7 |

### Progress
| Method | Path | Purpose | FR |
| ------ | ---- | ------- | -- |
| `GET` | `/api/paths/:id/progress` | Progress %, streak, weekly minutes (derived) | 7.1 |

## Contract source

Request/response shapes are Zod schemas in `@studypath/contracts`, imported by
both the handler and the client. The inferred types are the only "API types" —
there is no separate hand-written type that can drift.
