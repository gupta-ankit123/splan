import { z } from 'zod';
import { Id, LocalDate, SourceRange, TaskStatus, DifficultyRating } from './common.js';

export const PlanParams = z.object({
  /** max length of one task in minutes */
  sessionMinutes: z.number().int().min(5).max(480).default(45),
});
export type PlanParams = z.infer<typeof PlanParams>;

export const FeasibilityOption = z.object({
  kind: z.enum(['extend_deadline', 'trim_topics', 'add_time']),
  message: z.string(),
  /** structured payload per option kind */
  data: z.record(z.unknown()),
});
export type FeasibilityOption = z.infer<typeof FeasibilityOption>;

export const Task = z.object({
  id: Id,
  pathId: Id,
  planRunId: Id,
  topicId: Id,
  resourceId: Id.nullable(),
  title: z.string(),
  scheduledDate: LocalDate,
  estimateMinutes: z.number().int(),
  sourceRange: SourceRange.nullable(),
  status: TaskStatus,
  difficultyRating: DifficultyRating.nullable(),
  seq: z.number().int(),
});
export type Task = z.infer<typeof Task>;

export const PlanRun = z.object({
  id: Id,
  pathId: Id,
  feasible: z.boolean(),
  overflowMinutes: z.number().int().min(0),
  horizonStart: LocalDate,
  horizonEnd: LocalDate,
  report: z.array(FeasibilityOption),
  createdAt: z.string().datetime(),
});
export type PlanRun = z.infer<typeof PlanRun>;

export const PlanRunResult = z.object({
  planRun: PlanRun,
  tasks: z.array(Task),
});
export type PlanRunResult = z.infer<typeof PlanRunResult>;

export const MoveTaskInput = z.object({ scheduledDate: LocalDate });
export type MoveTaskInput = z.infer<typeof MoveTaskInput>;

export const CompleteTaskInput = z.object({ rating: DifficultyRating });
export type CompleteTaskInput = z.infer<typeof CompleteTaskInput>;
