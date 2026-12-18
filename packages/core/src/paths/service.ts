import { and, eq, inArray } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import {
  type AvailabilityInput,
  type CreatePathInput,
  type Path,
  type PathWithProgress,
  type UpdatePathInput,
} from '@studypath/contracts';
import { ConflictError, NotFoundError } from '../shared/errors.js';
import { recordEvent } from '../shared/events.js';
import { summary as progressSummary } from '../progress/service.js';

type PathRow = typeof tables.learningPaths.$inferSelect;

function toPath(row: PathRow): Path {
  return {
    id: row.id,
    name: row.name,
    goalType: row.goalType as Path['goalType'],
    targetOutcome: row.targetOutcome,
    level: row.level as Path['level'],
    depth: row.depth as Path['depth'],
    startDate: row.startDate,
    deadline: row.deadline,
    status: row.status as Path['status'],
    priorityWeight: row.priorityWeight,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createPath(userId: string, input: CreatePathInput): Promise<Path> {
  const db = getDb();
  const id = uuidv7();
  const [row] = await db
    .insert(tables.learningPaths)
    .values({
      id,
      userId,
      name: input.name,
      goalType: input.goalType,
      targetOutcome: input.targetOutcome ?? null,
      level: input.level,
      depth: input.depth,
      startDate: input.startDate,
      deadline: input.deadline ?? null,
      priorityWeight: input.priorityWeight,
    })
    .returning();
  await recordEvent(db, 'path.created', { pathId: id, userId });
  return toPath(row!);
}

async function requirePathRow(userId: string, id: string): Promise<PathRow> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.learningPaths)
    .where(and(eq(tables.learningPaths.id, id), eq(tables.learningPaths.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError('Path');
  return row;
}

export async function getPath(userId: string, id: string): Promise<Path> {
  return toPath(await requirePathRow(userId, id));
}

export async function updatePath(
  userId: string,
  id: string,
  patch: UpdatePathInput,
): Promise<Path> {
  const db = getDb();
  const row = await requirePathRow(userId, id);

  if (patch.expectedUpdatedAt && row.updatedAt.toISOString() !== patch.expectedUpdatedAt) {
    throw new ConflictError('This path was changed elsewhere. Reload and try again.', {
      currentUpdatedAt: row.updatedAt.toISOString(),
    });
  }

  const values: Partial<PathRow> = { updatedAt: new Date() };
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.targetOutcome !== undefined) values.targetOutcome = patch.targetOutcome;
  if (patch.level !== undefined) values.level = patch.level;
  if (patch.depth !== undefined) values.depth = patch.depth;
  if (patch.startDate !== undefined) values.startDate = patch.startDate;
  if (patch.deadline !== undefined) values.deadline = patch.deadline;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.priorityWeight !== undefined) values.priorityWeight = patch.priorityWeight;

  const [updated] = await db
    .update(tables.learningPaths)
    .set(values)
    .where(eq(tables.learningPaths.id, id))
    .returning();

  if (patch.status === 'archived') await recordEvent(db, 'path.archived', { pathId: id, userId });
  return toPath(updated!);
}

export async function setAvailability(
  userId: string,
  pathId: string,
  input: AvailabilityInput,
): Promise<void> {
  const db = getDb();
  await requirePathRow(userId, pathId); // ownership check
  await db.transaction(async (tx) => {
    await tx.delete(tables.pathAvailability).where(eq(tables.pathAvailability.pathId, pathId));
    if (input.perWeekday.length > 0) {
      await tx.insert(tables.pathAvailability).values(
        input.perWeekday.map((w) => ({
          id: uuidv7(),
          pathId,
          weekday: w.weekday,
          minutes: w.minutes,
        })),
      );
    }
  });
}

export async function getAvailability(
  userId: string,
  pathId: string,
): Promise<Record<number, number>> {
  const db = getDb();
  await requirePathRow(userId, pathId);
  const rows = await db
    .select()
    .from(tables.pathAvailability)
    .where(eq(tables.pathAvailability.pathId, pathId));
  const map: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  for (const r of rows) map[r.weekday] = r.minutes;
  return map;
}

export async function getPathNames(
  userId: string,
  ids: string[],
): Promise<Map<string, string>> {
  const db = getDb();
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({ id: tables.learningPaths.id, name: tables.learningPaths.name })
    .from(tables.learningPaths)
    .where(and(eq(tables.learningPaths.userId, userId), inArray(tables.learningPaths.id, ids)));
  for (const r of rows) map.set(r.id, r.name);
  return map;
}

export async function listPaths(userId: string, timezone: string): Promise<PathWithProgress[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(tables.learningPaths)
    .where(eq(tables.learningPaths.userId, userId));

  const out: PathWithProgress[] = [];
  for (const row of rows) {
    const prog = await progressSummary(userId, row.id, timezone);
    const [{ count } = { count: 0 }] = await db
      .select({ count: tables.resources.id })
      .from(tables.resources)
      .where(eq(tables.resources.pathId, row.id))
      .then((rs) => [{ count: rs.length }]);
    out.push({
      ...toPath(row),
      progressPercent: prog.percent,
      streakDays: prog.streakDays,
      weeklyMinutes: prog.weeklyMinutes,
      nextTask: prog.nextTask,
      resourceCount: count,
    });
  }
  // Active first, then most recently updated.
  out.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return a.updatedAt < b.updatedAt ? 1 : -1;
  });
  return out;
}
