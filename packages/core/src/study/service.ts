import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import {
  type DifficultyRating,
  type Note,
  type ProgressSummary,
  type SourceRange,
  type StudyView,
  type TodayTask,
} from '@studypath/contracts';
import { NotFoundError } from '../shared/errors.js';
import { recordEvent } from '../shared/events.js';
import { compareDates, todayInTz } from '../shared/dates.js';
import { getPathNames } from '../paths/service.js';
import { getTopic } from '../analysis/service.js';
import { getResource } from '../resources/service.js';
import { youtubeId } from '../resources/fetchers.js';
import { summary as progressSummary } from '../progress/service.js';

type TaskRow = typeof tables.tasks.$inferSelect;
type NoteRow = typeof tables.notes.$inferSelect;

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    topicId: row.topicId,
    body: row.body,
    anchorRef: (row.anchorRef as SourceRange | null) ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function requireTask(userId: string, taskId: string): Promise<TaskRow> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.tasks)
    .where(and(eq(tables.tasks.id, taskId), eq(tables.tasks.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError('Task');
  return row;
}

/** Today view (FR-6.1): due/overdue across all paths, overdue first. */
export async function today(userId: string, timezone: string): Promise<TodayTask[]> {
  const db = getDb();
  const todayDate = todayInTz(timezone);

  const rows = await db
    .select()
    .from(tables.tasks)
    .where(
      and(
        eq(tables.tasks.userId, userId),
        inArray(tables.tasks.status, ['scheduled', 'in_progress']),
      ),
    )
    .orderBy(asc(tables.tasks.scheduledDate), asc(tables.tasks.seq));

  const due = rows.filter((t) => compareDates(t.scheduledDate, todayDate) <= 0);
  const names = await getPathNames(userId, [...new Set(due.map((t) => t.pathId))]);

  return due.map((t) => ({
    taskId: t.id,
    pathId: t.pathId,
    pathName: names.get(t.pathId) ?? 'Path',
    topicId: t.topicId,
    title: t.title,
    scheduledDate: t.scheduledDate,
    estimateMinutes: t.estimateMinutes,
    overdue: compareDates(t.scheduledDate, todayDate) < 0,
    status: t.status,
  }));
}

export async function getStudyPayload(userId: string, taskId: string): Promise<StudyView> {
  const db = getDb();
  const task = await requireTask(userId, taskId);
  const topic = await getTopic(userId, task.topicId);

  let resource: StudyView['resource'] = null;
  if (task.resourceId) {
    try {
      const r = await getResource(userId, task.resourceId);
      const range = (task.range as SourceRange | null) ?? null;
      let embed: NonNullable<StudyView['resource']>['embed'] = null;
      if (r.kind === 'youtube' && r.sourceUrl) {
        embed = {
          provider: 'youtube',
          youtubeId: youtubeId(r.sourceUrl),
          startSeconds: range?.unit === 'seconds' ? range.start : null,
          endSeconds: range?.unit === 'seconds' ? range.end : null,
        };
      } else if (r.kind === 'pdf') {
        embed = { provider: 'pdf', youtubeId: null, startSeconds: null, endSeconds: null };
      } else if (r.kind === 'article') {
        embed = { provider: 'article', youtubeId: null, startSeconds: null, endSeconds: null };
      }
      resource = {
        id: r.id,
        kind: r.kind,
        title: r.title,
        sourceUrl: r.sourceUrl,
        range,
        embed,
      };
    } catch {
      resource = null;
    }
  }

  const [noteRow] = await db
    .select()
    .from(tables.notes)
    .where(eq(tables.notes.topicId, task.topicId))
    .limit(1);

  const [timeAgg] = await db
    .select({ total: sql<number>`coalesce(sum(${tables.taskTime.seconds}), 0)` })
    .from(tables.taskTime)
    .where(eq(tables.taskTime.taskId, taskId));

  return {
    task: {
      id: task.id,
      title: task.title,
      estimateMinutes: task.estimateMinutes,
      status: task.status,
    },
    topic: { id: topic.id, title: topic.title, summary: topic.summary },
    resource,
    note: noteRow ? toNote(noteRow) : null,
    secondsStudied: Number(timeAgg?.total ?? 0),
  };
}

/** Autosave a note per topic (FR-6.3). Survives re-plans (keyed by topic). */
export async function saveNote(
  userId: string,
  topicId: string,
  body: string,
  anchorRef: SourceRange | null = null,
): Promise<Note> {
  const db = getDb();
  const topic = await getTopic(userId, topicId); // ownership + pathId
  const [row] = await db
    .insert(tables.notes)
    .values({
      id: uuidv7(),
      userId,
      pathId: topic.pathId,
      topicId,
      body,
      anchorRef,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: tables.notes.topicId,
      set: { body, anchorRef, updatedAt: new Date() },
    })
    .returning();
  return toNote(row!);
}

/** Accrue tracked time via heartbeats (FR-6.4) and mark the task in progress. */
export async function addHeartbeat(
  userId: string,
  taskId: string,
  seconds: number,
  timezone: string,
): Promise<void> {
  const db = getDb();
  const task = await requireTask(userId, taskId);
  const day = todayInTz(timezone);
  await db
    .insert(tables.taskTime)
    .values({ taskId, userId, day, seconds })
    .onConflictDoUpdate({
      target: [tables.taskTime.taskId, tables.taskTime.day],
      set: { seconds: sql`${tables.taskTime.seconds} + ${seconds}` },
    });
  if (task.status === 'scheduled') {
    await db
      .update(tables.tasks)
      .set({ status: 'in_progress', updatedAt: new Date() })
      .where(eq(tables.tasks.id, taskId));
    await recordEvent(db, 'task.started', { taskId, pathId: task.pathId });
  }
}

export async function completeTask(
  userId: string,
  taskId: string,
  rating: DifficultyRating,
): Promise<void> {
  const db = getDb();
  const task = await requireTask(userId, taskId);
  await db
    .update(tables.tasks)
    .set({ status: 'completed', difficultyRating: rating, updatedAt: new Date() })
    .where(eq(tables.tasks.id, taskId));
  await recordEvent(db, 'task.completed', { taskId, pathId: task.pathId, rating });
}

export async function skipTask(userId: string, taskId: string): Promise<void> {
  const db = getDb();
  const task = await requireTask(userId, taskId);
  await db
    .update(tables.tasks)
    .set({ status: 'skipped', updatedAt: new Date() })
    .where(eq(tables.tasks.id, taskId));
  await recordEvent(db, 'task.skipped', { taskId, pathId: task.pathId });
}

export async function reopenTask(userId: string, taskId: string): Promise<void> {
  const db = getDb();
  await requireTask(userId, taskId);
  await db
    .update(tables.tasks)
    .set({ status: 'scheduled', difficultyRating: null, updatedAt: new Date() })
    .where(eq(tables.tasks.id, taskId));
}

/** Re-export the derived summary so the web layer has one study entrypoint. */
export async function progress(
  userId: string,
  pathId: string,
  timezone: string,
): Promise<ProgressSummary> {
  return progressSummary(userId, pathId, timezone);
}
