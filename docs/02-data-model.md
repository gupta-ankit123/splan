# 02 — Data model

The schema mirrors the domain modules: **each module owns its tables in its own
Postgres schema** (`paths`, `resources`, `analysis`, `scheduling`, `study`,
plus `platform` for cross-cutting tables). References across modules are **by
ID** — no foreign keys across schemas, so a module can be extracted later.

> Source of truth for the shape is `packages/db/src/schema/*`. This document is
> the conceptual overview and the rules that the schema enforces.

## Invariants (apply everywhere)

1. **Every user-owned row carries `user_id`.** Every query filters by it
   (per-user isolation, PRD NFR Security). There is no "admin sees all" path.
2. **Derived data is never stored.** Progress %, streaks and minutes studied are
   computed from `tasks` and `task_time`. See [Derived data](#derived-data).
3. **IDs are UUIDv7** (time-ordered) generated in the app, so inserts are
   index-friendly and sortable by creation.
4. **Timestamps are `timestamptz`**, stored in UTC. "Today" is computed in the
   user's timezone (`users.timezone`), never from the server clock.
5. **Money/estimates are explicit units:** time estimates are integer
   **minutes**; tracked time is integer **seconds**.

## Entities

### `platform` schema

| Table | Purpose |
| ----- | ------- |
| `users` | Profile mirror of the identity-provider account + `timezone`. |
| `outbox` | Transactional outbox: domain events written with the state change, relayed to the queue. `(id, type, payload, created_at, dispatched_at)`. |

### `paths` schema

| Table | Key columns | Notes |
| ----- | ----------- | ----- |
| `learning_paths` | `user_id`, `name`, `goal_type`, `target_outcome`, `level`, `depth`, `start_date`, `deadline?`, `status`, `priority_weight` | `status ∈ {active, paused, archived}`. `level ∈ {beginner, intermediate, advanced}`. `depth ∈ {overview, standard, deep}`. (FR-2.1, 2.4) |
| `path_availability` | `path_id`, `weekday` (0–6), `minutes` | One row per weekday with study time (FR-2.2). |

### `resources` schema

| Table | Key columns | Notes |
| ----- | ----------- | ----- |
| `resources` | `user_id`, `path_id`, `kind`, `source_url?`, `title?`, `status`, `failure_reason?`, `content_hash?`, `role`, `completed` | `kind ∈ {youtube, article, pdf, text}`. `status` = ingestion state machine (below). `role ∈ {main, supplementary}` (FR-3.9, P1). `content_hash` dedupes & caches (FR-3.7, 4.3). |
| `resource_chunks` | `resource_id`, `seq`, `text`, `start_ref?`, `end_ref?` | Extracted segments for analysis **only**; `*_ref` encodes a timestamp range (YouTube) or page/char range (PDF/article). Purged on retention schedule (privacy). |

**Ingestion state machine** (`resources.status`, FR-3.5):

```
pending → fetching → extracting → analyzing → ready
   └──────────────┴─────────────┴──────────▶ failed  (with failure_reason, FR-3.6)
```

Transitions are the only legal writes to `status`; enforced in code
(`resources` module), see [doc 04](./04-domain-modules.md).

### `analysis` schema

| Table | Key columns | Notes |
| ----- | ----------- | ----- |
| `topics` | `path_id`, `parent_id?`, `title`, `difficulty`, `estimate_minutes`, `order_key`, `status`, `ai_generated` | The roadmap tree. `status ∈ {pending, known, skipped}`. `order_key` is a fractional-index string for drag reorder without renumbering (FR-4.5). `ai_generated` labels AI topics (FR-4.7). |
| `topic_prerequisites` | `topic_id`, `requires_topic_id` | A requires B. **Cycles are rejected** at write time (FR-4.6). |
| `topic_sources` | `topic_id`, `resource_id`, `start_ref?`, `end_ref?`, `recommended` | Many-to-many: which segment of which resource teaches a topic (FR-4.4). `recommended` marks the best source (FR-4.9, P1). |
| `analysis_runs` | `resource_id`, `model`, `prompt_version`, `input_tokens`, `output_tokens`, `cost_estimate`, `status` | One LLM usage record per run (traceability, cost, PRD §10/§13). |
| `outline_cache` | `content_hash` (PK), `prompt_version`, `outline_json`, `created_at` | Shared cache of derived outlines, keyed by content hash + prompt version (FR-4.3). |

### `scheduling` schema

| Table | Key columns | Notes |
| ----- | ----------- | ----- |
| `plan_runs` | `path_id`, `feasible`, `overflow_minutes`, `horizon_start`, `horizon_end`, `params_json`, `created_at` | One schedule generation; records feasibility & overflow (FR-5.3). |
| `tasks` | `path_id`, `plan_run_id`, `topic_id`, `resource_id?`, `title`, `scheduled_date`, `estimate_minutes`, `start_ref?`, `end_ref?`, `status`, `difficulty_rating?`, `seq` | One scheduled study slice. `status ∈ {scheduled, in_progress, completed, skipped}`. `difficulty_rating ∈ {easy, right, hard}` (FR-6.5). |

**Regeneration rule (FR-5.4):** a new `plan_run` may only (re)write `tasks`
whose `status = scheduled`. Completed/skipped tasks and their notes are never
touched — enforced in the scheduling module and covered by a test.

### `study` schema

| Table | Key columns | Notes |
| ----- | ----------- | ----- |
| `notes` | `user_id`, `path_id`, `topic_id`, `body`, `anchor_ref?`, `updated_at` | Per-**topic**, independent of the task it was written in, so it survives re-plans (FR-6.3). Autosaved. `anchor_ref` optionally pins a timestamp/position. |
| `task_time` | `task_id`, `day` (date), `seconds` | Aggregated heartbeat time, one row per task per day (FR-6.4). Upserted by `+= seconds`. |

## Relationships (text ER)

```
users 1──* learning_paths 1──* path_availability
                │
                ├──* resources 1──* resource_chunks
                │
                ├──* topics (parent_id self-ref tree)
                │       ├──* topic_prerequisites (topic ⇄ requires)
                │       └──* topic_sources *──1 resources
                │
                ├──* plan_runs 1──* tasks *──1 topics
                │                      └──* task_time
                └──* notes *──1 topics
```

(All `*──1` across schemas are **logical** references by ID, not DB foreign
keys.)

## Derived data

Never stored. Always computed:

| Value | Derivation |
| ----- | ---------- |
| Path progress % | `completed tasks ÷ non-skipped tasks` for the path |
| Next task | Earliest `scheduled` task (overdue first) for the path |
| Streak | Consecutive days (in user tz) with ≥1 completed task or tracked time |
| Weekly minutes | `sum(task_time.seconds) / 60` over the user's current week |

Rationale: derived values can never drift from their source, and re-planning
can't corrupt them. See `progress` module in [doc 04](./04-domain-modules.md).

## Retention & privacy

- `resource_chunks.text` and raw fetched content are **analysis input only** and
  purged on a retention schedule (default 30 days after `ready`, configurable).
- Users can export all their data and delete their account + data (FR-1.3, P1):
  a per-user cascade across every schema keyed by `user_id`.
- No source content enters analytics events (PRD §14).

## pgvector (Phase 2)

Topic merging across resources (FR-4.9) needs embeddings. We reserve a
`analysis.topic_embeddings(topic_id, embedding vector(N))` table, populated by an
open-source embedding model (open question #4). The extension is enabled now
(`pgvector/pgvector` image) so no migration surprise later.
