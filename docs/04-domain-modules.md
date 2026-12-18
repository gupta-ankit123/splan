# 04 — Domain modules

`packages/core` is split into one folder per domain module. Each exposes a
small **public interface** (its `index.ts`) and keeps everything else private.
Callers (route handlers, worker, other modules) import only the interface.

## Anatomy of a module

```
core/src/<module>/
  index.ts        # public interface — the ONLY thing others import
  service.ts      # orchestration: transactions, calls db/ai, emits events
  <pure>.ts       # framework-free logic (chunk.ts, planner.ts, cycle.ts…)
  events.ts       # event types this module emits
  *.test.ts       # unit tests for the pure logic
```

## Boundary rules (enforced in CI — see [doc 08](./08-testing.md))

1. Import only your own folder, `shared/`, and the `contracts` / `db` / `ai`
   packages.
2. Reference other modules **by ID** through their interface — never import
   another module's `service.ts` internals, never join across Postgres schemas.
3. Publish change as **events**; subscribe to react. The event bus is in
   `shared/events.ts` (in-process emitter in the web process; backed by the
   outbox + queue for cross-process reactions).

## The modules

### `paths`
Owns learning paths and availability.
```ts
createPath(userId, input): Path
listPaths(userId): PathWithProgress[]      // dashboard, joins derived progress
getPath(userId, id): PathDetail
updatePath(userId, id, patch): Path        // includes pause/resume/archive
setAvailability(userId, id, perWeekday): void
```
Emits: `path.created`, `path.archived`.

### `resources`
Owns resources + chunks; drives the ingestion state machine; enqueues jobs.
```ts
addResource(userId, pathId, input): Resource      // status=pending, enqueues ingest
getResource(userId, id): Resource
listResources(userId, pathId): Resource[]
applyFallbackText(userId, id, text): Resource     // FR-3.6 manual paste
// state-machine transitions (worker-only):
markFetching / markExtracting / markAnalyzing / markReady / markFailed(reason)
saveChunks(resourceId, chunks[])
```
Enforces: dedupe by URL + content hash (FR-3.7); SSRF-safe fetch & limits
(FR-3.8, see [doc 09](./09-security-privacy.md)); legal status transitions only.
Emits: `resource.added`, `resource.ingested`, `resource.failed`.

### `analysis`
Owns the roadmap: topics, prerequisites, topic-sources, analysis runs, outline
cache. Turns AI output into a persisted, editable tree.
```ts
saveExtraction(resourceId, outline): void   // validated outline → topics/prereqs/sources
getRoadmap(userId, pathId): RoadmapTree      // tree + sources + overlap/gap notes
addTopic / renameTopic / deleteTopic / setTopicStatus(known|skipped)
reorder(pathId, orderedIds): void            // fractional index
setPrerequisites(topicId, requires[]): void  // rejects cycles (FR-4.6)
regenerate(userId, topicId): void            // re-run AI for a subtree (FR-4.7)
```
Pure helpers: `chunk.ts`, `cycle.ts` (cycle detection), `overlap.ts`.
Emits: `roadmap.generated`, `roadmap.edited`.

### `scheduling`
Owns plan runs + tasks. Pure planner + persistence.
```ts
generatePlan(userId, pathId, params): PlanRunResult   // calls planner.ts
getLatestPlan(userId, pathId): PlanRun
regenerate(userId, pathId): PlanRunResult             // scheduled tasks only (FR-5.4)
moveTask(userId, taskId, date): Task
```
Pure helper: `planner.ts` (see [doc 06](./06-scheduler.md)).
Emits: `plan.generated`.

### `study`
Owns notes + task time; serves the study screen and Today.
```ts
today(userId): TodayTask[]                 // across paths, overdue first (FR-6.1)
getStudyPayload(userId, taskId): StudyView // embed info + note + source refs
saveNote(userId, topicId, body, anchor?): Note   // autosave, per topic
addHeartbeat(userId, taskId, seconds): void      // task_time += seconds
completeTask(userId, taskId, rating): void
skipTask(userId, taskId): void
reopenTask(userId, taskId): void
```
Emits: `task.started`, `task.completed`, `task.skipped`.

### `progress`
No tables. Pure derivation over `tasks` + `task_time`.
```ts
summary(userId, pathId): { percent, streakDays, weeklyMinutes, nextTask }
```
All values computed on read (see [doc 02 Derived data](./02-data-model.md#derived-data)).

## Shared (`core/src/shared/`)
Cross-cutting, domain-agnostic helpers: event bus, `LocalDate`/timezone utils,
error types (`NotFoundError`, `ForbiddenError`, `ConflictError`), UUIDv7, the
`withUser` guard that every service call runs through for isolation.
