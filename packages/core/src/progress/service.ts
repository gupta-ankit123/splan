import { and, eq, inArray } from 'drizzle-orm';
import { getDb, tables } from '@studypath/db';
import type { LocalDate, ProgressSummary } from '@studypath/contracts';
import { addDays, compareDates, startOfWeek, todayInTz } from '../shared/dates.js';

/** Consecutive days with activity, ending today or yesterday (user tz). */
export function computeStreak(activeDays: Set<LocalDate>, today: LocalDate): number {
  if (activeDays.size === 0) return 0;
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  if (!activeDays.has(cursor)) return 0;
  let streak = 0;
  while (activeDays.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * Derive progress for a path. Nothing here is stored (docs/02 Derived data):
 * every value is computed from `scheduling.tasks` and `study.task_time`.
 */
export async function summary(
  userId: string,
  pathId: string,
  timezone: string,
): Promise<ProgressSummary> {
  const db = getDb();

  const taskRows = await db
    .select()
    .from(tables.tasks)
    .where(and(eq(tables.tasks.userId, userId), eq(tables.tasks.pathId, pathId)));

  const nonSkipped = taskRows.filter((t) => t.status !== 'skipped');
  const completed = taskRows.filter((t) => t.status === 'completed');
  const percent = nonSkipped.length > 0 ? Math.round((completed.length / nonSkipped.length) * 100) : 0;

  const scheduled = taskRows
    .filter((t) => t.status === 'scheduled')
    .sort((a, b) => compareDates(a.scheduledDate, b.scheduledDate) || a.seq - b.seq);
  const next = scheduled[0];

  const today = todayInTz(timezone);
  const weekStart = startOfWeek(today);

  let weeklyMinutes = 0;
  const activeDays = new Set<LocalDate>();
  const taskIds = taskRows.map((t) => t.id);
  if (taskIds.length > 0) {
    const times = await db
      .select()
      .from(tables.taskTime)
      .where(and(eq(tables.taskTime.userId, userId), inArray(tables.taskTime.taskId, taskIds)));
    for (const row of times) {
      if (row.seconds > 0) activeDays.add(row.day);
      if (compareDates(row.day, weekStart) >= 0 && compareDates(row.day, today) <= 0) {
        weeklyMinutes += row.seconds;
      }
    }
  }
  weeklyMinutes = Math.floor(weeklyMinutes / 60);

  return {
    pathId,
    percent,
    streakDays: computeStreak(activeDays, today),
    weeklyMinutes,
    completedTasks: completed.length,
    totalTasks: nonSkipped.length,
    nextTask: next
      ? { taskId: next.id, title: next.title, scheduledDate: next.scheduledDate }
      : null,
  };
}
