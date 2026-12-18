import {
  pgSchema,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';

export const resourcesSchema = pgSchema('resources');

export const resources = resourcesSchema.table(
  'resources',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    pathId: uuid('path_id').notNull(),
    kind: text('kind').notNull(), // youtube | article | pdf | text
    sourceUrl: text('source_url'),
    storageKey: text('storage_key'), // for pdf (StorageProvider key)
    rawText: text('raw_text'), // pasted text (kind=text) or paste fallback (FR-3.6)
    title: text('title'),
    status: text('status').notNull().default('pending'),
    failureReason: text('failure_reason'),
    contentHash: text('content_hash'),
    role: text('role').notNull().default('main'),
    completed: boolean('completed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    byPath: index('resources_path_idx').on(t.pathId),
    byUser: index('resources_user_idx').on(t.userId),
    byHash: index('resources_hash_idx').on(t.contentHash),
  }),
);

export const resourceChunks = resourcesSchema.table(
  'resource_chunks',
  {
    id: uuid('id').primaryKey(),
    resourceId: uuid('resource_id').notNull(),
    seq: integer('seq').notNull(),
    text: text('text').notNull(),
    range: jsonb('range'), // SourceRange | null
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byResource: index('resource_chunks_resource_idx').on(t.resourceId) }),
);
