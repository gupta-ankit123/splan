import type { AnalyseInput } from '@studypath/contracts';
import { analyzeResource, saveExtraction } from './analysis/index.js';
import { chunkText } from './analysis/chunk.js';
import {
  fetchArticle,
  fetchPastedText,
  fetchYouTube,
  getRawText,
  getResourceRow,
  markAnalyzing,
  markExtracting,
  markFailed,
  markFetching,
  markReady,
  saveChunks,
  setTitleIfEmpty,
  type FetchedResource,
} from './resources/index.js';
import { DomainError } from './shared/errors.js';

/**
 * End-to-end ingestion for one resource (docs/01 request flow). Lives in `core`
 * so the worker is a thin BullMQ adapter and this is unit/integration testable.
 * Idempotent: re-running a `ready` resource recomputes the same outline (the
 * cache makes the AI step a no-op), so a job retry is safe (ADR-0004).
 */
export async function runIngestion(resourceId: string, userId: string): Promise<void> {
  const resource = await getResourceRow(resourceId);

  try {
    await markFetching(resourceId);

    // A paste fallback (raw_text present) wins over re-fetching (FR-3.6).
    const rawText = await getRawText(resourceId);
    let fetched: FetchedResource;
    if (rawText && rawText.trim().length > 0) {
      fetched = fetchPastedText(rawText, resource.title ?? undefined);
    } else {
      switch (resource.kind) {
        case 'text':
          throw new DomainError('UNPROCESSABLE', 'No text was provided for this resource');
        case 'article':
          fetched = await fetchArticle(resource.sourceUrl!);
          break;
        case 'youtube':
          fetched = await fetchYouTube(resource.sourceUrl!);
          break;
        case 'pdf':
          throw new DomainError(
            'UNPROCESSABLE',
            'PDF text extraction is not available yet — paste the text instead.',
          );
        default:
          throw new DomainError('UNPROCESSABLE', `Unsupported resource kind ${resource.kind}`);
      }
    }

    await setTitleIfEmpty(resourceId, fetched.title);

    await markExtracting(resourceId);
    const chunks = chunkText(fetched.text, { totalRange: fetched.range });
    if (chunks.length === 0) {
      throw new DomainError('UNPROCESSABLE', 'No analysable text was found');
    }
    await saveChunks(resourceId, chunks);

    await markAnalyzing(resourceId);
    const input: AnalyseInput = {
      kind: resource.kind as AnalyseInput['kind'],
      title: fetched.title ?? resource.title ?? undefined,
      chunks: chunks.map((c) => ({ seq: c.seq, text: c.text, range: c.range })),
    };
    const { outline, contentHash } = await analyzeResource(resourceId, input);
    await saveExtraction(userId, resource.pathId, resourceId, outline);

    await markReady(resourceId, contentHash);
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Ingestion failed';
    await markFailed(resourceId, reason);
    // Do not rethrow: a failed resource is a visible, recoverable end state
    // (FR-3.6), not a job error to retry blindly.
  }
}
