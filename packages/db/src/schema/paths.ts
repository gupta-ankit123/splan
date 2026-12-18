import { pgSchema, text, timestamp, uuid, integer, date, index } from 'drizzle-orm/pg-core';

export const pathsSchema = pgSchema('paths');

export const learningPaths = pathsSchema.table(
  'learning_paths',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(), // logical ref → platform.users.id
    name: text('name').notNull(),
    goalType: text('goal_type').notNull().default('general'),
    targetOutcome: text('target_outcome'),
    level: text('level').notNull().default('beginner'),
    depth: text('depth').notNull().default('standard'),
    startDate: date('start_date').notNull(),
    deadline: date('deadline'),
    status: text('status').notNull().default('active'),
    priorityWeight: integer('priority_weight').notNull().default(5),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byUser: index('learning_paths_user_idx').on(t.userId) }),
);

export const pathAvailability = pathsSchema.table(
  'path_availability',
  {
    id: uuid('id').primaryKey(),
    pathId: uuid('path_id').notNull(),
    weekday: integer('weekday').notNull(), // 0..6
    minutes: integer('minutes').notNull().default(0),
  },
  (t) => ({ byPath: index('path_availability_path_idx').on(t.pathId) }),
);
