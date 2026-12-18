import { z } from 'zod';
import { Id, LocalDate, ResourceKind, SourceRange } from './common.js';

export const SaveNoteInput = z.object({
  body: z.string().max(100_000),
  anchorRef: SourceRange.nullable().optional(),
});
export type SaveNoteInput = z.infer<typeof SaveNoteInput>;

export const HeartbeatInput = z.object({
  seconds: z.number().int().min(1).max(600),
});
export type HeartbeatInput = z.infer<typeof HeartbeatInput>;

export const Note = z.object({
  id: Id,
  topicId: Id,
  body: z.string(),
  anchorRef: SourceRange.nullable(),
  updatedAt: z.string().datetime(),
});
export type Note = z.infer<typeof Note>;

export const TodayTask = z.object({
  taskId: Id,
  pathId: Id,
  pathName: z.string(),
  topicId: Id,
  title: z.string(),
  scheduledDate: LocalDate,
  estimateMinutes: z.number().int(),
  overdue: z.boolean(),
  status: z.string(),
});
export type TodayTask = z.infer<typeof TodayTask>;

export const StudyView = z.object({
  task: z.object({
    id: Id,
    title: z.string(),
    estimateMinutes: z.number().int(),
    status: z.string(),
  }),
  topic: z.object({ id: Id, title: z.string(), summary: z.string().nullable() }),
  resource: z
    .object({
      id: Id,
      kind: ResourceKind,
      title: z.string().nullable(),
      sourceUrl: z.string().nullable(),
      range: SourceRange.nullable(),
      /** derived embed info for the player/viewer */
      embed: z
        .object({
          provider: z.enum(['youtube', 'pdf', 'article']),
          youtubeId: z.string().nullable(),
          startSeconds: z.number().int().nullable(),
          endSeconds: z.number().int().nullable(),
        })
        .nullable(),
    })
    .nullable(),
  note: Note.nullable(),
  secondsStudied: z.number().int().min(0),
});
export type StudyView = z.infer<typeof StudyView>;

export const ProgressSummary = z.object({
  pathId: Id,
  percent: z.number().min(0).max(100),
  streakDays: z.number().int().min(0),
  weeklyMinutes: z.number().int().min(0),
  completedTasks: z.number().int().min(0),
  totalTasks: z.number().int().min(0),
  nextTask: z
    .object({ taskId: Id, title: z.string(), scheduledDate: LocalDate })
    .nullable(),
});
export type ProgressSummary = z.infer<typeof ProgressSummary>;
