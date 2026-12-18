import {
  pgSchema,
  text,
  timestamp,
  uuid,
  integer,
  jsonb,
  date,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';

export const studySchema = pgSchema('study');

/** One note per topic (FR-6.3): independent of tasks, survives re-plans. */
export const notes = studySchema.table(
  'notes',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    pathId: uuid('path_id').notNull(),
    topicId: uuid('topic_id').notNull().unique(),
    body: text('body').notNull().default(''),
    anchorRef: jsonb('anchor_ref'), // SourceRange | null
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byTopic: index('notes_topic_idx').on(t.topicId) }),
);

/** Aggregated heartbeat time (FR-6.4): one row per task per day. */
export const taskTime = studySchema.table(
  'task_time',
  {
    taskId: uuid('task_id').notNull(),
    userId: uuid('user_id').notNull(),
    day: date('day').notNull(),
    seconds: integer('seconds').notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.taskId, t.day] }),
    byUserDay: index('task_time_user_day_idx').on(t.userId, t.day),
  }),
);
