import { z } from 'zod';
import { Depth, GoalType, Id, LocalDate, Level, PathStatus, Weekday } from './common.js';

export const CreatePathInput = z.object({
  name: z.string().min(1).max(200),
  goalType: GoalType.default('general'),
  targetOutcome: z.string().max(1000).optional(),
  level: Level.default('beginner'),
  depth: Depth.default('standard'),
  startDate: LocalDate,
  deadline: LocalDate.optional(),
  priorityWeight: z.number().int().min(1).max(10).default(5),
});
export type CreatePathInput = z.infer<typeof CreatePathInput>;

export const UpdatePathInput = z
  .object({
    name: z.string().min(1).max(200),
    targetOutcome: z.string().max(1000).nullable(),
    level: Level,
    depth: Depth,
    startDate: LocalDate,
    deadline: LocalDate.nullable(),
    status: PathStatus,
    priorityWeight: z.number().int().min(1).max(10),
    /** Optimistic concurrency: the updatedAt the client last read. */
    expectedUpdatedAt: z.string().datetime().optional(),
  })
  .partial();
export type UpdatePathInput = z.infer<typeof UpdatePathInput>;

export const AvailabilityInput = z.object({
  /** minutes per weekday, indexed 0 (Sun) .. 6 (Sat) */
  perWeekday: z.array(z.object({ weekday: Weekday, minutes: z.number().int().min(0).max(1440) })),
});
export type AvailabilityInput = z.infer<typeof AvailabilityInput>;

export const Path = z.object({
  id: Id,
  name: z.string(),
  goalType: GoalType,
  targetOutcome: z.string().nullable(),
  level: Level,
  depth: Depth,
  startDate: LocalDate,
  deadline: LocalDate.nullable(),
  status: PathStatus,
  priorityWeight: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Path = z.infer<typeof Path>;

export const PathWithProgress = Path.extend({
  progressPercent: z.number().min(0).max(100),
  streakDays: z.number().int().min(0),
  weeklyMinutes: z.number().int().min(0),
  nextTask: z
    .object({ taskId: Id, title: z.string(), scheduledDate: LocalDate })
    .nullable(),
  resourceCount: z.number().int().min(0),
});
export type PathWithProgress = z.infer<typeof PathWithProgress>;
