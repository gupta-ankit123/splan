import { z } from 'zod';
import { Difficulty, Id, SourceRange, TopicStatus } from './common.js';

// --- AI I/O contract (FR-4.1, FR-4.2) --------------------------------------
// The LLM must return exactly this shape. Output is validated against it
// before anything is persisted; failure triggers one retry, then a visible
// failure. See docs/05-ai-pipeline.md.

export const ExtractedTopic = z.object({
  /** Stable-within-output id the model assigns, used to express prereqs. */
  ref: z.string().min(1),
  title: z.string().min(1).max(300),
  summary: z.string().max(2000).optional(),
  difficulty: Difficulty,
  estimateMinutes: z.number().int().min(1).max(100_000),
  /** parent topic ref, or null for a root topic */
  parentRef: z.string().nullable(),
  /** refs of topics that must be learned first */
  prerequisiteRefs: z.array(z.string()).default([]),
  /** where in this resource the topic is taught */
  sourceRange: SourceRange.optional(),
});
export type ExtractedTopic = z.infer<typeof ExtractedTopic>;

export const AnalyseOutput = z.object({
  resourceTitle: z.string().max(300).optional(),
  topics: z.array(ExtractedTopic).min(1).max(500),
});
export type AnalyseOutput = z.infer<typeof AnalyseOutput>;

// Input the pipeline hands to the provider.
export const AnalyseInput = z.object({
  kind: z.enum(['youtube', 'article', 'pdf', 'text']),
  title: z.string().optional(),
  chunks: z.array(
    z.object({
      seq: z.number().int().min(0),
      text: z.string(),
      range: SourceRange.optional(),
    }),
  ),
});
export type AnalyseInput = z.infer<typeof AnalyseInput>;

// --- Roadmap read model (FR-4.4) -------------------------------------------

export const RoadmapTopic = z.object({
  id: Id,
  parentId: Id.nullable(),
  title: z.string(),
  summary: z.string().nullable(),
  difficulty: Difficulty,
  estimateMinutes: z.number().int(),
  orderKey: z.string(),
  status: TopicStatus,
  aiGenerated: z.boolean(),
  prerequisiteIds: z.array(Id),
  sources: z.array(
    z.object({
      resourceId: Id,
      resourceTitle: z.string().nullable(),
      range: SourceRange.nullable(),
      recommended: z.boolean(),
    }),
  ),
  updatedAt: z.string().datetime(),
});
export type RoadmapTopic = z.infer<typeof RoadmapTopic>;

export const Roadmap = z.object({
  pathId: Id,
  topics: z.array(RoadmapTopic),
  /** Human-readable notes: overlaps detected, gaps found (FR-4.9/4.10, P1). */
  notes: z.array(z.object({ kind: z.enum(['overlap', 'gap']), message: z.string() })),
});
export type Roadmap = z.infer<typeof Roadmap>;

// --- Roadmap edits (FR-4.5, 4.6, 4.7) --------------------------------------

export const AddTopicInput = z.object({
  pathId: Id,
  parentId: Id.nullable(),
  title: z.string().min(1).max(300),
  difficulty: Difficulty.default('medium'),
  estimateMinutes: z.number().int().min(1).default(30),
});
export type AddTopicInput = z.infer<typeof AddTopicInput>;

export const UpdateTopicInput = z
  .object({
    title: z.string().min(1).max(300),
    status: TopicStatus,
    parentId: Id.nullable(),
    estimateMinutes: z.number().int().min(1),
    difficulty: Difficulty,
    expectedUpdatedAt: z.string().datetime().optional(),
  })
  .partial();
export type UpdateTopicInput = z.infer<typeof UpdateTopicInput>;

export const ReorderInput = z.object({
  /** topic ids in their new sibling order (within one parent) */
  orderedIds: z.array(Id).min(1),
  parentId: Id.nullable(),
});
export type ReorderInput = z.infer<typeof ReorderInput>;

export const SetPrerequisitesInput = z.object({
  requires: z.array(Id),
});
export type SetPrerequisitesInput = z.infer<typeof SetPrerequisitesInput>;
