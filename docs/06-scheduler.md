# 06 — The scheduler

> **The scheduler is deterministic code, not an LLM** (PRD §8.5). Same inputs →
> same plan, every time. This makes plans explainable ("why is this on
> Tuesday?") and reproducible, and keeps planning free of per-run LLM cost.

Location: `packages/core/src/scheduling/planner.ts` — a **pure function** with no
I/O, so it is exhaustively unit-testable (see [doc 08](./08-testing.md)).

## Inputs

```ts
type PlanInput = {
  startDate: LocalDate;              // path.start_date, in user tz
  deadline?: LocalDate;              // optional
  availability: Record<Weekday, number>; // minutes per weekday (FR-2.2)
  sessionMinutes: number;            // max length of one task (default 45)
  topics: TopicNode[];               // ordered roadmap, excluding known/skipped
  prerequisites: Edge[];             // topic → requires topic (acyclic, FR-4.6)
  completed: Set<TaskKey>;           // tasks already done (regeneration, FR-5.4)
};
```

Each topic carries `estimateMinutes` and its assigned source segments.

## Algorithm

1. **Topological order.** Sort topics so every prerequisite precedes its
   dependents (FR-5.1). Ties break by the roadmap `order_key`, so the plan
   follows the order the user sees. The graph is guaranteed acyclic because
   cycles are rejected at write time (FR-4.6); the planner still asserts it.
2. **Split into session-sized tasks (FR-5.2).** A topic estimated at more than
   `sessionMinutes` becomes several tasks, each ≤ `sessionMinutes`, carrying a
   slice of the source segment range (`start_ref`/`end_ref`) so the study screen
   can seek to the right part.
3. **Greedy day-fill.** Walk forward from `startDate`. For each date, take that
   weekday's available minutes and pack the next tasks (respecting topological
   order and that a task cannot start before its prerequisites' tasks are all
   scheduled on an earlier-or-equal day). Days with 0 availability are skipped.
4. **Respect completed work (FR-5.4).** On regeneration, completed/skipped tasks
   are fixed points: their minutes are removed from the backlog and their days
   are left untouched. Only `scheduled` tasks are reflowed.
5. **Feasibility (FR-5.3).**
   - If there is no deadline: the plan simply spans as many days as needed;
     `feasible = true`.
   - If there is a deadline: sum the task minutes that fall **after** the
     deadline → `overflowMinutes`. `feasible = overflowMinutes === 0`.
   - When not feasible, the report offers three options with concrete numbers:
     - **Extend deadline** to the computed finish date.
     - **Trim topics:** list the lowest-priority / optional (deepest, latest)
       topics whose removal clears the overflow.
     - **Add time:** the extra minutes/day needed to finish by the deadline.

## Output

```ts
type PlanResult = {
  tasks: PlannedTask[];              // date, estimate, topic, source range, seq
  feasible: boolean;
  overflowMinutes: number;
  horizon: { start: LocalDate; end: LocalDate };
  report: FeasibilityOption[];       // empty when feasible
};
```

The scheduling module persists this as a `plan_run` + `tasks` (see
[doc 02](./02-data-model.md)).

## Worked example (acceptance criterion, PRD §8.10)

> 5 h/week availability, 20 h of tasks → schedule spans **≥ 4 weeks**, and
> reports overflow if the deadline is earlier.

20 h ÷ 5 h/week = 4 weeks minimum. With availability spread across, say, Mon/Wed/
Sat, the greedy fill lays tasks on those days for ≥ 4 calendar weeks. If the
deadline is 3 weeks out, ~5 h of tasks fall past it → `overflowMinutes = 300`,
`feasible = false`, and the report says: extend to the week-4 date, **or** trim
~5 h of optional topics, **or** add ~1 h 40 m/week.

## Phase-2 hooks (not in MVP)

- **Adaptive re-plan (FR-5.6):** triggered when the user is behind; chooses among
  the same three options automatically and proposes one.
- **Pace correction (FR-5.7):** multiply future estimates by an observed
  pace factor derived from `task_time` vs `estimate_minutes` and difficulty
  ratings. The planner takes a `paceFactor` parameter already; MVP passes `1.0`.

## Why greedy and not an optimiser?

For the MVP, a greedy forward fill is predictable, O(tasks), trivially
explainable, and matches how learners think ("do the next thing on the next free
evening"). An ILP/optimiser would be opaque and overkill. If scheduling quality
becomes a problem we revisit — but the pure-function boundary means we can swap
the algorithm without touching any caller.
