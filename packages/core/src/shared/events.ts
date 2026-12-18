import { tables, uuidv7, type Database } from '@studypath/db';

/**
 * Domain events (docs/01). Written to the transactional outbox in the same
 * transaction as the state change (ADR-0004) so nothing is lost, and emitted
 * in-process for same-process reactions (e.g. metrics).
 */
export type DomainEventType =
  | 'path.created'
  | 'path.archived'
  | 'resource.added'
  | 'resource.ingested'
  | 'resource.failed'
  | 'roadmap.generated'
  | 'roadmap.edited'
  | 'plan.generated'
  | 'task.started'
  | 'task.completed'
  | 'task.skipped';

export interface DomainEvent<T = unknown> {
  type: DomainEventType;
  payload: T;
}

type Handler = (e: DomainEvent) => void;
const handlers = new Map<DomainEventType, Set<Handler>>();

export function on(type: DomainEventType, handler: Handler): () => void {
  const set = handlers.get(type) ?? new Set<Handler>();
  set.add(handler);
  handlers.set(type, set);
  return () => set.delete(handler);
}

/**
 * Persist an event to the outbox (on the given tx/db) and emit it in-process.
 * Pass the transaction `db` so the write commits atomically with the change.
 */
export async function recordEvent(
  db: Database,
  type: DomainEventType,
  payload: unknown,
): Promise<void> {
  await db.insert(tables.outbox).values({ id: uuidv7(), type, payload });
  for (const h of handlers.get(type) ?? []) {
    try {
      h({ type, payload });
    } catch {
      // In-process side-effects must never break the main flow.
    }
  }
}
