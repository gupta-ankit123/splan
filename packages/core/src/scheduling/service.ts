import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import {
  type FeasibilityOption,
  type LocalDate,
  type PlanParams,
  type PlanRun,
  type PlanRunResult,
  type SourceRange,
  type Task,
  type Weekday,
} from '@studypath/contracts';
import { NotFoundError } from '../shared/errors.js';
import { recordEvent } from '../shared/events.js';
import { todayInTz } from '../shared/dates.js';
import type { Edge } from '../shared/graph.js';
import { plan, type PlannerTopic } from './planner.js';
import { getPath, getAvailability } from '../paths/service.js';
import { getRoadmap } from '../analysis/service.js';

type TaskRow = typeof tables.tasks.$inferSelect;
type PlanRunRow = typeof tables.planRuns.$inferSelect;

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    pathId: row.pathId,
    planRunId: row.planRunId,
    topicId: row.topicId,
    resourceId: row.resourceId,
    title: row.title,
    scheduledDate: row.scheduledDate,
    estimateMinutes: row.estimateMinutes,
    sourceRange: (row.range as SourceRange | null) ?? null,
    status: row.status as Task['status'],
    difficultyRating: (row.difficultyRating as Task['difficultyRating']) ?? null,
    seq: row.seq,
  };
}

function toPlanRun(row: PlanRunRow): PlanRun {
  return {
    id: row.id,
    pathId: row.pathId,
    feasible: row.feasible,
    overflowMinutes: row.overflowMinutes,
    horizonStart: row.horizonStart,
    horizonEnd: row.horizonEnd,
    report: row.report as FeasibilityOption[],
    createdAt: row.createdAt.toISOString(),
  };
}

/** Build planner inputs from the current roadmap (excluding known/skipped). */
async function buildPlannerTopics(
  userId: string,
  pathId: string,
): Promise<{ topics: PlannerTopic[]; prerequisites: Edge[] }> {
  const roadmap = await getRoadmap(userId, pathId);
  const included = roadmap.topics.filter((t) => t.status === 'pending');
  const includedSet = new Set(included.map((t) => t.id));

  const topics: PlannerTopic[] = included.map((t) => {
    const src = t.sources.find((s) => s.recommended) ?? t.sources[0];
    return {
      id: t.id,
      title: t.title,
      estimateMinutes: t.estimateMinutes,
      orderKey: t.orderKey,
      resourceId: src?.resourceId ?? null,
      sourceRange: src?.range ?? null,
    };
  });

  const prerequisites: Edge[] = [];
  for (const t of included) {
    for (const req of t.prerequisiteIds) {
      if (includedSet.has(req)) prerequisites.push({ from: t.id, to: req });
    }
  }
  return { topics, prerequisites };
}

async function persistPlan(
  userId: string,
  pathId: string,
  startDate: LocalDate,
  deadline: LocalDate | null,
  availability: Record<Weekday, number>,
  params: PlanParams,
  preservedTaskIds: string[] = [],
): Promise<PlanRunResult> {
  const db = getDb();
  const { topics, prerequisites } = await buildPlannerTopics(userId, pathId);

  const result = plan({
    startDate,
    deadline,
    availability,
    sessionMinutes: params.sessionMinutes,
    topics,
    prerequisites,
  });

  const planRunId = uuidv7();
  const out = await db.transaction(async (tx) => {
    // Remove re-plannable tasks (everything not explicitly preserved).
    if (preservedTaskIds.length > 0) {
      const toDelete = await tx
        .select({ id: tables.tasks.id })
        .from(tables.tasks)
        .where(eq(tables.tasks.pathId, pathId));
      const deletableIds = toDelete.map((t) => t.id).filter((id) => !preservedTaskIds.includes(id));
      if (deletableIds.length) {
        await tx.delete(tables.tasks).where(inArray(tables.tasks.id, deletableIds));
      }
    } else {
      await tx.delete(tables.tasks).where(eq(tables.tasks.pathId, pathId));
    }

    const [planRow] = await tx
      .insert(tables.planRuns)
      .values({
        id: planRunId,
        userId,
        pathId,
        feasible: result.feasible,
        overflowMinutes: result.overflowMinutes,
        horizonStart: result.horizon.start,
        horizonEnd: result.horizon.end,
        report: result.report,
        paramsJson: params,
      })
      .returning();

    const taskRows =
      result.tasks.length > 0
        ? await tx
            .insert(tables.tasks)
            .values(
              result.tasks.map((t) => ({
                id: uuidv7(),
                userId,
                pathId,
                planRunId,
                topicId: t.topicId,
                resourceId: t.resourceId ?? null,
                title: t.title,
                scheduledDate: t.scheduledDate,
                estimateMinutes: t.estimateMinutes,
                range: (t.sourceRange ?? null) as SourceRange | null,
                status: 'scheduled' as const,
                seq: t.seq,
              })),
            )
            .returning()
        : [];

    await recordEvent(tx as unknown as typeof db, 'plan.generated', {
      pathId,
      feasible: result.feasible,
    });
    return { planRun: toPlanRun(planRow!), tasks: taskRows.map(toTask) };
  });
  return out;
}

/** Full (re)generation — replaces all tasks (FR-5.1–5.3). */
export async function generatePlan(
  userId: string,
  pathId: string,
  params: PlanParams,
): Promise<PlanRunResult> {
  const path = await getPath(userId, pathId);
  const availability = (await getAvailability(userId, pathId)) as Record<Weekday, number>;
  return persistPlan(userId, pathId, path.startDate, path.deadline, availability, params);
}

/**
 * Incremental re-plan (FR-5.4): completed and skipped tasks are preserved
 * (and their notes, which live per-topic). Only `scheduled`/`in_progress`
 * tasks are reflowed, starting from today.
 */
export async function regenerate(
  userId: string,
  pathId: string,
  timezone: string,
): Promise<PlanRunResult> {
  const db = getDb();
  const path = await getPath(userId, pathId);
  const availability = (await getAvailability(userId, pathId)) as Record<Weekday, number>;

  const existing = await db
    .select()
    .from(tables.tasks)
    .where(and(eq(tables.tasks.userId, userId), eq(tables.tasks.pathId, pathId)));
  const preserved = existing.filter((t) => t.status === 'completed' || t.status === 'skipped');

  const today = todayInTz(timezone);
  const start = today > path.startDate ? today : path.startDate;
  const params: PlanParams = { sessionMinutes: 45 };
  return persistPlan(
    userId,
    pathId,
    start,
    path.deadline,
    availability,
    params,
    preserved.map((t) => t.id),
  );
}

export async function getLatestPlan(userId: string, pathId: string): Promise<PlanRun | null> {
  const db = getDb();
  await getPath(userId, pathId);
  const [row] = await db
    .select()
    .from(tables.planRuns)
    .where(and(eq(tables.planRuns.userId, userId), eq(tables.planRuns.pathId, pathId)))
    .orderBy(desc(tables.planRuns.createdAt))
    .limit(1);
  return row ? toPlanRun(row) : null;
}

export async function listTasks(userId: string, pathId: string): Promise<Task[]> {
  const db = getDb();
  await getPath(userId, pathId);
  const rows = await db
    .select()
    .from(tables.tasks)
    .where(and(eq(tables.tasks.userId, userId), eq(tables.tasks.pathId, pathId)));
  return rows.map(toTask);
}

export async function moveTask(userId: string, taskId: string, date: LocalDate): Promise<Task> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.tasks)
    .where(and(eq(tables.tasks.id, taskId), eq(tables.tasks.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError('Task');
  const [updated] = await db
    .update(tables.tasks)
    .set({ scheduledDate: date, updatedAt: new Date() })
    .where(eq(tables.tasks.id, taskId))
    .returning();
  return toTask(updated!);
}
