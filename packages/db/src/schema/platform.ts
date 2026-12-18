import { pgSchema, text, timestamp, jsonb, uuid } from 'drizzle-orm/pg-core';

export const platform = pgSchema('platform');

export const users = platform.table('users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name'),
  timezone: text('timezone').notNull().default('UTC'), // FR-1.2
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Transactional outbox (ADR-0004). Domain events are written here in the same
 * transaction as the state change, then a relay publishes them to the queue.
 */
export const outbox = platform.table('outbox', {
  id: uuid('id').primaryKey(),
  type: text('type').notNull(),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
});
