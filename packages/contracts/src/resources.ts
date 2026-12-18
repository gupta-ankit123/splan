import { z } from 'zod';
import { Id, ResourceKind, ResourceRole, ResourceStatus } from './common.js';

export const AddResourceInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('youtube'), url: z.string().url(), title: z.string().optional() }),
  z.object({ kind: z.literal('article'), url: z.string().url(), title: z.string().optional() }),
  z.object({
    kind: z.literal('pdf'),
    storageKey: z.string().min(1),
    title: z.string().optional(),
  }),
  z.object({
    kind: z.literal('text'),
    text: z.string().min(1).max(500_000),
    title: z.string().optional(),
  }),
]);
export type AddResourceInput = z.infer<typeof AddResourceInput>;

export const FallbackTextInput = z.object({
  text: z.string().min(1).max(500_000),
});
export type FallbackTextInput = z.infer<typeof FallbackTextInput>;

export const Resource = z.object({
  id: Id,
  pathId: Id,
  kind: ResourceKind,
  sourceUrl: z.string().nullable(),
  title: z.string().nullable(),
  status: ResourceStatus,
  failureReason: z.string().nullable(),
  role: ResourceRole,
  completed: z.boolean(),
  contentHash: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Resource = z.infer<typeof Resource>;

/** Legal ingestion state-machine transitions (FR-3.5). */
export const INGESTION_TRANSITIONS: Record<ResourceStatus, ResourceStatus[]> = {
  pending: ['fetching', 'failed'],
  fetching: ['extracting', 'failed'],
  extracting: ['analyzing', 'failed'],
  analyzing: ['ready', 'failed'],
  ready: [],
  // failed is terminal unless the user supplies a paste fallback, which
  // restarts at 'extracting' (handled explicitly by the service, not here).
  failed: [],
};

export function canTransition(from: ResourceStatus, to: ResourceStatus): boolean {
  return INGESTION_TRANSITIONS[from]?.includes(to) ?? false;
}
