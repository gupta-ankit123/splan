import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import {
  type AddTopicInput,
  type AnalyseOutput,
  type Roadmap,
  type RoadmapTopic,
  type SourceRange,
  type TopicStatus,
  type UpdateTopicInput,
} from '@studypath/contracts';
import { ConflictError, NotFoundError } from '../shared/errors.js';
import { recordEvent } from '../shared/events.js';
import { between } from '../shared/order-key.js';
import { detectCycle, type Edge } from '../shared/graph.js';
import { getResource } from '../resources/service.js';
import { getPath } from '../paths/service.js';

type TopicRow = typeof tables.topics.$inferSelect;

async function nextRootKeyStart(pathId: string, parentId: string | null): Promise<string | null> {
  const db = getDb();
  const where = parentId
    ? and(eq(tables.topics.pathId, pathId), eq(tables.topics.parentId, parentId))
    : and(eq(tables.topics.pathId, pathId), isNull(tables.topics.parentId));
  const [row] = await db
    .select({ orderKey: tables.topics.orderKey })
    .from(tables.topics)
    .where(where)
    .orderBy(desc(tables.topics.orderKey))
    .limit(1);
  return row?.orderKey ?? null;
}

/**
 * Persist a validated outline into the path's roadmap (FR-4.1, 4.4). New
 * resources append after existing topics; Phase 2 adds true cross-source merge.
 */
export async function saveExtraction(
  userId: string,
  pathId: string,
  resourceId: string,
  outline: AnalyseOutput,
): Promise<void> {
  const db = getDb();

  // Map AI refs → new topic ids.
  const idByRef = new Map<string, string>();
  for (const t of outline.topics) idByRef.set(t.ref, uuidv7());

  // Order keys per parent group, preserving output order.
  const lastKeyByParent = new Map<string | null, string | null>();
  lastKeyByParent.set(null, await nextRootKeyStart(pathId, null));

  const topicValues: (typeof tables.topics.$inferInsert)[] = [];
  const sourceValues: (typeof tables.topicSources.$inferInsert)[] = [];

  for (const t of outline.topics) {
    const id = idByRef.get(t.ref)!;
    const parentId = t.parentRef ? (idByRef.get(t.parentRef) ?? null) : null;
    if (!lastKeyByParent.has(parentId)) lastKeyByParent.set(parentId, null);
    const start = lastKeyByParent.get(parentId) ?? null;
    const orderKey = between(start, null);
    lastKeyByParent.set(parentId, orderKey);

    topicValues.push({
      id,
      userId,
      pathId,
      parentId,
      title: t.title,
      summary: t.summary ?? null,
      difficulty: t.difficulty,
      estimateMinutes: t.estimateMinutes,
      orderKey,
      status: 'pending',
      aiGenerated: true,
    });

    sourceValues.push({
      id: uuidv7(),
      topicId: id,
      resourceId,
      range: (t.sourceRange ?? null) as SourceRange | null,
      recommended: true,
    });
  }

  // Prerequisites, dropping any edge that would introduce a cycle (FR-4.6).
  const prereqValues: { topicId: string; requiresTopicId: string }[] = [];
  const edges: Edge[] = [];
  const nodeIds = [...idByRef.values()];
  for (const t of outline.topics) {
    const from = idByRef.get(t.ref)!;
    for (const reqRef of t.prerequisiteRefs) {
      const to = idByRef.get(reqRef);
      if (!to || to === from) continue;
      const candidate = [...edges, { from, to }];
      if (detectCycle(nodeIds, candidate)) continue; // skip cyclic edge
      edges.push({ from, to });
      prereqValues.push({ topicId: from, requiresTopicId: to });
    }
  }

  await db.transaction(async (tx) => {
    await tx.insert(tables.topics).values(topicValues);
    if (sourceValues.length) await tx.insert(tables.topicSources).values(sourceValues);
    if (prereqValues.length) await tx.insert(tables.topicPrerequisites).values(prereqValues);
    await recordEvent(tx as unknown as typeof db, 'roadmap.generated', {
      pathId,
      resourceId,
      topicCount: topicValues.length,
    });
  });
}

// --- Read model ------------------------------------------------------------

export async function getRoadmap(userId: string, pathId: string): Promise<Roadmap> {
  const db = getDb();
  await getPath(userId, pathId);

  const topicRows = await db
    .select()
    .from(tables.topics)
    .where(and(eq(tables.topics.userId, userId), eq(tables.topics.pathId, pathId)))
    .orderBy(asc(tables.topics.orderKey));

  const ids = topicRows.map((t) => t.id);
  const idSet = new Set(ids);

  const prereqRows = ids.length
    ? await db
        .select()
        .from(tables.topicPrerequisites)
        .where(inArray(tables.topicPrerequisites.topicId, ids))
    : [];
  const sourceRows = ids.length
    ? await db.select().from(tables.topicSources).where(inArray(tables.topicSources.topicId, ids))
    : [];

  const prereqByTopic = new Map<string, string[]>();
  for (const p of prereqRows) {
    const arr = prereqByTopic.get(p.topicId) ?? [];
    arr.push(p.requiresTopicId);
    prereqByTopic.set(p.topicId, arr);
  }

  // Resolve resource titles via the resources interface (FR-4.4).
  const resourceIds = [...new Set(sourceRows.map((s) => s.resourceId))];
  const titleById = new Map<string, string | null>();
  for (const rid of resourceIds) {
    try {
      const r = await getResource(userId, rid);
      titleById.set(rid, r.title);
    } catch {
      titleById.set(rid, null);
    }
  }
  const sourcesByTopic = new Map<string, RoadmapTopic['sources']>();
  for (const s of sourceRows) {
    const arr = sourcesByTopic.get(s.topicId) ?? [];
    arr.push({
      resourceId: s.resourceId,
      resourceTitle: titleById.get(s.resourceId) ?? null,
      range: (s.range as SourceRange | null) ?? null,
      recommended: s.recommended,
    });
    sourcesByTopic.set(s.topicId, arr);
  }

  const topics: RoadmapTopic[] = topicRows.map((t) => ({
    id: t.id,
    // A dangling parent (deleted ancestor) is shown at root.
    parentId: t.parentId && idSet.has(t.parentId) ? t.parentId : null,
    title: t.title,
    summary: t.summary,
    difficulty: t.difficulty as RoadmapTopic['difficulty'],
    estimateMinutes: t.estimateMinutes,
    orderKey: t.orderKey,
    status: t.status as TopicStatus,
    aiGenerated: t.aiGenerated,
    prerequisiteIds: prereqByTopic.get(t.id) ?? [],
    sources: sourcesByTopic.get(t.id) ?? [],
    updatedAt: t.updatedAt.toISOString(),
  }));

  return { pathId, topics, notes: [] };
}

// --- Edits (FR-4.5, 4.6) ---------------------------------------------------

export async function getTopic(
  userId: string,
  topicId: string,
): Promise<{ id: string; pathId: string; title: string; summary: string | null }> {
  const row = await requireTopic(userId, topicId);
  return { id: row.id, pathId: row.pathId, title: row.title, summary: row.summary };
}

async function requireTopic(userId: string, topicId: string): Promise<TopicRow> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.topics)
    .where(and(eq(tables.topics.id, topicId), eq(tables.topics.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError('Topic');
  return row;
}

export async function addTopic(userId: string, input: AddTopicInput): Promise<{ id: string }> {
  const db = getDb();
  await getPath(userId, input.pathId);
  const start = await nextRootKeyStart(input.pathId, input.parentId);
  const id = uuidv7();
  await db.insert(tables.topics).values({
    id,
    userId,
    pathId: input.pathId,
    parentId: input.parentId,
    title: input.title,
    difficulty: input.difficulty,
    estimateMinutes: input.estimateMinutes,
    orderKey: between(start, null),
    status: 'pending',
    aiGenerated: false,
  });
  await recordEvent(db, 'roadmap.edited', { pathId: input.pathId, edit: 'add' });
  return { id };
}

export async function updateTopic(
  userId: string,
  topicId: string,
  patch: UpdateTopicInput,
): Promise<void> {
  const db = getDb();
  const row = await requireTopic(userId, topicId);
  if (patch.expectedUpdatedAt && row.updatedAt.toISOString() !== patch.expectedUpdatedAt) {
    throw new ConflictError('This topic was changed elsewhere. Reload and try again.', {
      currentUpdatedAt: row.updatedAt.toISOString(),
    });
  }
  const values: Partial<TopicRow> = { updatedAt: new Date() };
  if (patch.title !== undefined) values.title = patch.title;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.estimateMinutes !== undefined) values.estimateMinutes = patch.estimateMinutes;
  if (patch.difficulty !== undefined) values.difficulty = patch.difficulty;
  if (patch.parentId !== undefined) {
    values.parentId = patch.parentId;
    const start = await nextRootKeyStart(row.pathId, patch.parentId);
    values.orderKey = between(start, null);
  }
  await db.update(tables.topics).set(values).where(eq(tables.topics.id, topicId));
  await recordEvent(db, 'roadmap.edited', { pathId: row.pathId, edit: 'update' });
}

export async function deleteTopic(userId: string, topicId: string): Promise<void> {
  const db = getDb();
  const row = await requireTopic(userId, topicId);
  await db.transaction(async (tx) => {
    await tx.delete(tables.topicPrerequisites).where(eq(tables.topicPrerequisites.topicId, topicId));
    await tx
      .delete(tables.topicPrerequisites)
      .where(eq(tables.topicPrerequisites.requiresTopicId, topicId));
    await tx.delete(tables.topicSources).where(eq(tables.topicSources.topicId, topicId));
    await tx.delete(tables.topics).where(eq(tables.topics.id, topicId));
  });
  await recordEvent(db, 'roadmap.edited', { pathId: row.pathId, edit: 'delete' });
}

export async function reorder(
  userId: string,
  pathId: string,
  orderedIds: string[],
): Promise<void> {
  const db = getDb();
  await getPath(userId, pathId);
  // Verify all ids belong to the path.
  const rows = await db
    .select({ id: tables.topics.id })
    .from(tables.topics)
    .where(and(eq(tables.topics.pathId, pathId), inArray(tables.topics.id, orderedIds)));
  if (rows.length !== orderedIds.length) {
    throw new ConflictError('Reorder set does not match the roadmap. Reload and try again.');
  }
  await db.transaction(async (tx) => {
    let prev: string | null = null;
    for (const id of orderedIds) {
      const key = between(prev, null);
      prev = key;
      await tx
        .update(tables.topics)
        .set({ orderKey: key, updatedAt: new Date() })
        .where(eq(tables.topics.id, id));
    }
  });
  await recordEvent(db, 'roadmap.edited', { pathId, edit: 'reorder' });
}

export async function setPrerequisites(
  userId: string,
  topicId: string,
  requires: string[],
): Promise<void> {
  const db = getDb();
  const row = await requireTopic(userId, topicId);

  // Build the full prerequisite graph for the path with the proposed edges.
  const topicRows = await db
    .select({ id: tables.topics.id })
    .from(tables.topics)
    .where(eq(tables.topics.pathId, row.pathId));
  const nodeIds = topicRows.map((t) => t.id);
  const nodeSet = new Set(nodeIds);
  for (const r of requires) {
    if (!nodeSet.has(r)) throw new ConflictError('Prerequisite is not in this path');
    if (r === topicId) throw new ConflictError('A topic cannot require itself');
  }

  const existing = await db
    .select()
    .from(tables.topicPrerequisites)
    .where(inArray(tables.topicPrerequisites.topicId, nodeIds));
  const edges: Edge[] = existing
    .filter((e) => e.topicId !== topicId)
    .map((e) => ({ from: e.topicId, to: e.requiresTopicId }));
  for (const r of requires) edges.push({ from: topicId, to: r });

  const cycle = detectCycle(nodeIds, edges);
  if (cycle) {
    throw new ConflictError('These prerequisites would create a cycle', { cycle });
  }

  await db.transaction(async (tx) => {
    await tx.delete(tables.topicPrerequisites).where(eq(tables.topicPrerequisites.topicId, topicId));
    if (requires.length) {
      await tx
        .insert(tables.topicPrerequisites)
        .values(requires.map((r) => ({ topicId, requiresTopicId: r })));
    }
  });
  await recordEvent(db, 'roadmap.edited', { pathId: row.pathId, edit: 'prerequisites' });
}
