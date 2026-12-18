import { z } from 'zod';

/** UUIDv7 string (validated loosely as a UUID; v7 is generated app-side). */
export const Id = z.string().uuid();
export type Id = z.infer<typeof Id>;

/** ISO date (no time), interpreted in the user's timezone. */
export const LocalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');
export type LocalDate = z.infer<typeof LocalDate>;

export const Weekday = z.number().int().min(0).max(6); // 0 = Sunday … 6 = Saturday
export type Weekday = z.infer<typeof Weekday>;

// --- Domain enums -----------------------------------------------------------

export const PathStatus = z.enum(['active', 'paused', 'archived']);
export type PathStatus = z.infer<typeof PathStatus>;

export const Level = z.enum(['beginner', 'intermediate', 'advanced']);
export type Level = z.infer<typeof Level>;

export const Depth = z.enum(['overview', 'standard', 'deep']);
export type Depth = z.infer<typeof Depth>;

export const GoalType = z.enum(['exam', 'interview', 'project', 'general']);
export type GoalType = z.infer<typeof GoalType>;

export const ResourceKind = z.enum(['youtube', 'article', 'pdf', 'text']);
export type ResourceKind = z.infer<typeof ResourceKind>;

export const ResourceStatus = z.enum([
  'pending',
  'fetching',
  'extracting',
  'analyzing',
  'ready',
  'failed',
]);
export type ResourceStatus = z.infer<typeof ResourceStatus>;

export const ResourceRole = z.enum(['main', 'supplementary']);
export type ResourceRole = z.infer<typeof ResourceRole>;

export const Difficulty = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof Difficulty>;

export const TopicStatus = z.enum(['pending', 'known', 'skipped']);
export type TopicStatus = z.infer<typeof TopicStatus>;

export const TaskStatus = z.enum(['scheduled', 'in_progress', 'completed', 'skipped']);
export type TaskStatus = z.infer<typeof TaskStatus>;

export const DifficultyRating = z.enum(['easy', 'right', 'hard']);
export type DifficultyRating = z.infer<typeof DifficultyRating>;

/**
 * A source range: where in a resource a topic/task lives.
 * YouTube → seconds; PDF/article/text → character or page offsets.
 */
export const SourceRange = z.object({
  unit: z.enum(['seconds', 'chars', 'pages']),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
});
export type SourceRange = z.infer<typeof SourceRange>;

// --- API error envelope -----------------------------------------------------

export const ErrorCode = z.enum([
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'UNPROCESSABLE',
  'RATE_LIMITED',
  'INTERNAL',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ApiError = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;
