import {
  pgSchema,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  jsonb,
  date,
  index,
} from 'drizzle-orm/pg-core';

export const schedulingSchema = pgSchema('scheduling');

export const planRuns = schedulingSchema.table(
  'plan_runs',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    pathId: uuid('path_id').notNull(),
    feasible: boolean('feasible').notNull(),
    overflowMinutes: integer('overflow_minutes').notNull().default(0),
    horizonStart: date('horizon_start').notNull(),
    horizonEnd: date('horizon_end').notNull(),
    report: jsonb('report').notNull(), // FeasibilityOption[]
    paramsJson: jsonb('params_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byPath: index('plan_runs_path_idx').on(t.pathId) }),
);

export const tasks = schedulingSchema.table(
  'tasks',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    pathId: uuid('path_id').notNull(),
    planRunId: uuid('plan_run_id').notNull(),
    topicId: uuid('topic_id').notNull(),
    resourceId: uuid('resource_id'),
    title: text('title').notNull(),
    scheduledDate: date('scheduled_date').notNull(),
    estimateMinutes: integer('estimate_minutes').notNull(),
    range: jsonb('range'), // SourceRange | null
    status: text('status').notNull().default('scheduled'),
    difficultyRating: text('difficulty_rating'),
    seq: integer('seq').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byPath: index('tasks_path_idx').on(t.pathId),
    byUserDate: index('tasks_user_date_idx').on(t.userId, t.scheduledDate),
    byTopic: index('tasks_topic_idx').on(t.topicId),
  }),
);
