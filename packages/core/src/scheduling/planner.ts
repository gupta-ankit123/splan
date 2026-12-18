import type { FeasibilityOption, LocalDate, SourceRange, Weekday } from '@studypath/contracts';
import { addDays, compareDates, weekdayOf } from '../shared/dates.js';
import { topologicalOrder, type Edge } from '../shared/graph.js';

export interface PlannerTopic {
  id: string;
  title: string;
  estimateMinutes: number;
  orderKey: string;
  resourceId?: string | null;
  sourceRange?: SourceRange | null;
}

export interface PlannerInput {
  startDate: LocalDate;
  deadline?: LocalDate | null;
  /** minutes available per weekday, 0 (Sun) .. 6 (Sat) */
  availability: Record<Weekday, number>;
  sessionMinutes: number;
  topics: PlannerTopic[];
  /** `from` requires `to` */
  prerequisites: Edge[];
  /** cap on days to schedule, safety valve */
  maxDays?: number;
  /** Phase-2: multiply estimates by observed pace (MVP passes 1.0) */
  paceFactor?: number;
}

export interface PlannedTask {
  topicId: string;
  title: string;
  resourceId?: string | null;
  sourceRange?: SourceRange | null;
  estimateMinutes: number;
  scheduledDate: LocalDate;
  seq: number;
}

export interface PlanResult {
  tasks: PlannedTask[];
  feasible: boolean;
  overflowMinutes: number;
  horizon: { start: LocalDate; end: LocalDate };
  report: FeasibilityOption[];
}

interface PendingTask {
  topicId: string;
  title: string;
  resourceId?: string | null;
  sourceRange?: SourceRange | null;
  minutes: number;
}

/** Split a topic into session-sized tasks (FR-5.2), slicing its source range. */
function splitTopic(topic: PlannerTopic, sessionMinutes: number, paceFactor: number): PendingTask[] {
  const total = Math.max(1, Math.round(topic.estimateMinutes * paceFactor));
  if (total <= sessionMinutes) {
    return [
      {
        topicId: topic.id,
        title: topic.title,
        resourceId: topic.resourceId ?? null,
        sourceRange: topic.sourceRange ?? null,
        minutes: total,
      },
    ];
  }
  const parts = Math.ceil(total / sessionMinutes);
  const per = Math.ceil(total / parts);
  const out: PendingTask[] = [];
  let remaining = total;
  for (let i = 0; i < parts; i++) {
    const minutes = Math.min(per, remaining);
    remaining -= minutes;
    let range: SourceRange | null = null;
    if (topic.sourceRange) {
      const span = topic.sourceRange.end - topic.sourceRange.start;
      const s = topic.sourceRange.start + Math.round((span * i) / parts);
      const e = topic.sourceRange.start + Math.round((span * (i + 1)) / parts);
      range = { unit: topic.sourceRange.unit, start: s, end: e };
    }
    out.push({
      topicId: topic.id,
      title: parts > 1 ? `${topic.title} (part ${i + 1}/${parts})` : topic.title,
      resourceId: topic.resourceId ?? null,
      sourceRange: range,
      minutes,
    });
  }
  return out;
}

/**
 * Deterministic scheduler (ADR-0007, docs/06). Pure: same inputs → same plan.
 */
export function plan(input: PlannerInput): PlanResult {
  const sessionMinutes = Math.max(5, input.sessionMinutes);
  const paceFactor = input.paceFactor ?? 1;
  const maxDays = input.maxDays ?? 3650;

  // 1. Topological order (prereqs first), tie-broken by roadmap order key.
  const byId = new Map(input.topics.map((t) => [t.id, t]));
  const order = topologicalOrder(
    input.topics.map((t) => t.id),
    input.prerequisites,
    (id) => byId.get(id)?.orderKey ?? id,
  );

  // 2. Expand into session-sized tasks in that order.
  const pending: PendingTask[] = [];
  for (const id of order) {
    const topic = byId.get(id);
    if (!topic) continue;
    pending.push(...splitTopic(topic, sessionMinutes, paceFactor));
  }

  // 3. Greedy forward day-fill against weekday availability.
  const tasks: PlannedTask[] = [];
  let date = input.startDate;
  let seq = 0;
  let dayCount = 0;
  let queueIdx = 0;

  while (queueIdx < pending.length && dayCount < maxDays) {
    const wd = weekdayOf(date);
    let dayBudget = input.availability[wd] ?? 0;
    while (queueIdx < pending.length) {
      const task = pending[queueIdx]!;
      // Always place at least one task on a day with any budget, even if the
      // task is longer than the remaining budget (it was already capped to a
      // session; a session longer than a day's budget still gets its own day).
      const placedToday = tasks.length > 0 && tasks[tasks.length - 1]!.scheduledDate === date;
      if (dayBudget <= 0) break;
      if (task.minutes > dayBudget && placedToday) break;
      tasks.push({
        topicId: task.topicId,
        title: task.title,
        resourceId: task.resourceId,
        sourceRange: task.sourceRange,
        estimateMinutes: task.minutes,
        scheduledDate: date,
        seq: seq++,
      });
      dayBudget -= task.minutes;
      queueIdx++;
    }
    date = addDays(date, 1);
    dayCount++;
  }

  const horizonEnd = tasks.length > 0 ? tasks[tasks.length - 1]!.scheduledDate : input.startDate;

  // 4. Feasibility against the deadline (FR-5.3).
  let overflowMinutes = 0;
  const report: FeasibilityOption[] = [];
  if (input.deadline) {
    for (const t of tasks) {
      if (compareDates(t.scheduledDate, input.deadline) > 0) overflowMinutes += t.estimateMinutes;
    }
    const unplaced = pending.slice(queueIdx).reduce((n, t) => n + t.minutes, 0);
    overflowMinutes += unplaced;

    if (overflowMinutes > 0) {
      report.push({
        kind: 'extend_deadline',
        message: `Extend the deadline to ${horizonEnd} to fit everything.`,
        data: { newDeadline: horizonEnd },
      });
      report.push({
        kind: 'trim_topics',
        message: `Remove about ${overflowMinutes} minutes of lower-priority topics to meet ${input.deadline}.`,
        data: { minutesToTrim: overflowMinutes },
      });
      const weeklyAvail = (Object.values(input.availability) as number[]).reduce((a, b) => a + b, 0);
      report.push({
        kind: 'add_time',
        message: `Add study time to meet ${input.deadline}.`,
        data: { overflowMinutes, currentWeeklyMinutes: weeklyAvail },
      });
    }
  }

  return {
    tasks,
    feasible: overflowMinutes === 0,
    overflowMinutes,
    horizon: { start: input.startDate, end: horizonEnd },
    report,
  };
}
