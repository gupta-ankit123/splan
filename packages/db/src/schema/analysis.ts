import {
  pgSchema,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  jsonb,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';

export const analysisSchema = pgSchema('analysis');

export const topics = analysisSchema.table(
  'topics',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    pathId: uuid('path_id').notNull(),
    parentId: uuid('parent_id'), // self-ref (logical)
    title: text('title').notNull(),
    summary: text('summary'),
    difficulty: text('difficulty').notNull().default('medium'),
    estimateMinutes: integer('estimate_minutes').notNull().default(30),
    orderKey: text('order_key').notNull(), // fractional index for drag reorder
    status: text('status').notNull().default('pending'), // pending|known|skipped
    aiGenerated: boolean('ai_generated').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byPath: index('topics_path_idx').on(t.pathId),
    byParent: index('topics_parent_idx').on(t.parentId),
  }),
);

export const topicPrerequisites = analysisSchema.table(
  'topic_prerequisites',
  {
    topicId: uuid('topic_id').notNull(),
    requiresTopicId: uuid('requires_topic_id').notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.topicId, t.requiresTopicId] }) }),
);

export const topicSources = analysisSchema.table(
  'topic_sources',
  {
    id: uuid('id').primaryKey(),
    topicId: uuid('topic_id').notNull(),
    resourceId: uuid('resource_id').notNull(),
    range: jsonb('range'), // SourceRange | null
    recommended: boolean('recommended').notNull().default(false),
  },
  (t) => ({
    byTopic: index('topic_sources_topic_idx').on(t.topicId),
    byResource: index('topic_sources_resource_idx').on(t.resourceId),
  }),
);

export const analysisRuns = analysisSchema.table('analysis_runs', {
  id: uuid('id').primaryKey(),
  resourceId: uuid('resource_id').notNull(),
  model: text('model').notNull(),
  promptVersion: text('prompt_version').notNull(),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  costEstimate: integer('cost_estimate_micros').notNull().default(0), // USD micros
  status: text('status').notNull(), // ok | validation_failed | error
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Shared cross-user cache of derived outlines, keyed by content hash + prompt. */
export const outlineCache = analysisSchema.table(
  'outline_cache',
  {
    contentHash: text('content_hash').notNull(),
    promptVersion: text('prompt_version').notNull(),
    outlineJson: jsonb('outline_json').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.contentHash, t.promptVersion] }) }),
);
