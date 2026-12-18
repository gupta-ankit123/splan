import { and, desc, eq, isNull } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import {
  type AddResourceInput,
  type Resource,
  type ResourceStatus,
  canTransition,
} from '@studypath/contracts';
import { ConflictError, NotFoundError, ValidationError } from '../shared/errors.js';
import { recordEvent } from '../shared/events.js';
import { getJobQueue } from '../shared/queue.js';
import { getPath } from '../paths/service.js';

type ResourceRow = typeof tables.resources.$inferSelect;

function toResource(row: ResourceRow): Resource {
  return {
    id: row.id,
    pathId: row.pathId,
    kind: row.kind as Resource['kind'],
    sourceUrl: row.sourceUrl,
    title: row.title,
    status: row.status as ResourceStatus,
    failureReason: row.failureReason,
    role: row.role as Resource['role'],
    completed: row.completed,
    contentHash: row.contentHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function addResource(
  userId: string,
  pathId: string,
  input: AddResourceInput,
): Promise<Resource> {
  const db = getDb();
  await getPath(userId, pathId); // ownership check (throws if not owned)

  // Dedupe by URL within the path (FR-3.7).
  if (input.kind === 'youtube' || input.kind === 'article') {
    const [dup] = await db
      .select({ id: tables.resources.id })
      .from(tables.resources)
      .where(and(eq(tables.resources.pathId, pathId), eq(tables.resources.sourceUrl, input.url)))
      .limit(1);
    if (dup) throw new ConflictError('This URL is already in the path');
  }

  const id = uuidv7();
  const base = {
    id,
    userId,
    pathId,
    status: 'pending' as const,
    title: input.title ?? null,
  };

  const values =
    input.kind === 'text'
      ? { ...base, kind: 'text', rawText: input.text }
      : input.kind === 'pdf'
        ? { ...base, kind: 'pdf', storageKey: input.storageKey }
        : { ...base, kind: input.kind, sourceUrl: input.url };

  const [row] = await db.insert(tables.resources).values(values).returning();
  await recordEvent(db, 'resource.added', { resourceId: id, pathId, userId, kind: input.kind });

  // Idempotent enqueue keyed by resource id (ADR-0004).
  await getJobQueue().enqueue('ingest-resource', { resourceId: id, userId }, { jobId: id });
  return toResource(row!);
}

export async function getResource(userId: string, id: string): Promise<Resource> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.resources)
    .where(and(eq(tables.resources.id, id), eq(tables.resources.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError('Resource');
  return toResource(row);
}

export async function listResources(userId: string, pathId: string): Promise<Resource[]> {
  const db = getDb();
  await getPath(userId, pathId);
  const rows = await db
    .select()
    .from(tables.resources)
    .where(and(eq(tables.resources.userId, userId), eq(tables.resources.pathId, pathId)))
    .orderBy(desc(tables.resources.createdAt));
  return rows.map(toResource);
}

export async function deleteResource(userId: string, id: string): Promise<void> {
  const db = getDb();
  const res = await getResource(userId, id); // ownership + existence
  await db.transaction(async (tx) => {
    await tx.delete(tables.resourceChunks).where(eq(tables.resourceChunks.resourceId, id));
    await tx.delete(tables.resources).where(eq(tables.resources.id, res.id));
  });
}

/** Manual paste fallback after a failure (FR-3.6): store text and re-queue. */
export async function applyFallbackText(
  userId: string,
  id: string,
  text: string,
): Promise<Resource> {
  const db = getDb();
  await getResource(userId, id); // ownership
  const [row] = await db
    .update(tables.resources)
    .set({ rawText: text, status: 'pending', failureReason: null, updatedAt: new Date() })
    .where(eq(tables.resources.id, id))
    .returning();
  await getJobQueue().enqueue('ingest-resource', { resourceId: id, userId }, { jobId: `${id}:retry` });
  return toResource(row!);
}

// --- Worker-only state-machine transitions ---------------------------------

async function transition(
  id: string,
  to: ResourceStatus,
  extra: Partial<ResourceRow> = {},
): Promise<void> {
  const db = getDb();
  const [row] = await db
    .select({ status: tables.resources.status })
    .from(tables.resources)
    .where(eq(tables.resources.id, id))
    .limit(1);
  if (!row) throw new NotFoundError('Resource');
  const from = row.status as ResourceStatus;
  // Fallback re-runs start from 'pending' again; allow re-entering the pipeline.
  if (from !== to && !canTransition(from, to) && !(to === 'fetching' && from === 'pending')) {
    throw new ValidationError(`Illegal ingestion transition ${from} → ${to}`);
  }
  await db
    .update(tables.resources)
    .set({ status: to, updatedAt: new Date(), ...extra })
    .where(eq(tables.resources.id, id));
}

export const markFetching = (id: string) => transition(id, 'fetching');
export const markExtracting = (id: string) => transition(id, 'extracting');
export const markAnalyzing = (id: string) => transition(id, 'analyzing');
export const markReady = (id: string, contentHash?: string) =>
  transition(id, 'ready', contentHash ? { contentHash } : {});
export async function markFailed(id: string, reason: string): Promise<void> {
  const db = getDb();
  await db
    .update(tables.resources)
    .set({ status: 'failed', failureReason: reason.slice(0, 500), updatedAt: new Date() })
    .where(eq(tables.resources.id, id));
}

export async function setTitleIfEmpty(id: string, title: string | null): Promise<void> {
  if (!title) return;
  const db = getDb();
  await db
    .update(tables.resources)
    .set({ title })
    .where(and(eq(tables.resources.id, id), isNull(tables.resources.title)));
}

export async function getRawText(id: string): Promise<string | null> {
  const db = getDb();
  const [row] = await db
    .select({ rawText: tables.resources.rawText })
    .from(tables.resources)
    .where(eq(tables.resources.id, id))
    .limit(1);
  return row?.rawText ?? null;
}

export async function saveChunks(
  resourceId: string,
  chunks: { seq: number; text: string; range?: unknown }[],
): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.delete(tables.resourceChunks).where(eq(tables.resourceChunks.resourceId, resourceId));
    if (chunks.length > 0) {
      await tx.insert(tables.resourceChunks).values(
        chunks.map((c) => ({
          id: uuidv7(),
          resourceId,
          seq: c.seq,
          text: c.text,
          range: c.range ?? null,
        })),
      );
    }
  });
}

export async function getResourceRow(id: string): Promise<ResourceRow> {
  const db = getDb();
  const [row] = await db.select().from(tables.resources).where(eq(tables.resources.id, id)).limit(1);
  if (!row) throw new NotFoundError('Resource');
  return row;
}
