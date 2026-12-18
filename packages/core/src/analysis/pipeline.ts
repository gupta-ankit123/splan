import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { getDb, tables, uuidv7 } from '@studypath/db';
import { AnalyseOutput, type AnalyseInput } from '@studypath/contracts';
import { AiError, EXTRACT_PROMPT_VERSION, getAiProvider } from '@studypath/ai';
import type { AnalyseOutput as Outline } from '@studypath/contracts';

/** SHA-256 of normalised text — the dedupe + cache key (FR-3.7, FR-4.3). */
export function hashContent(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim().toLowerCase();
  return createHash('sha256').update(normalized).digest('hex');
}

async function recordRun(
  resourceId: string,
  model: string,
  inputTokens: number,
  outputTokens: number,
  status: string,
): Promise<void> {
  const db = getDb();
  await db.insert(tables.analysisRuns).values({
    id: uuidv7(),
    resourceId,
    model,
    promptVersion: EXTRACT_PROMPT_VERSION,
    inputTokens,
    outputTokens,
    status,
  });
}

export interface AnalyzeResult {
  outline: Outline;
  contentHash: string;
  cached: boolean;
}

/**
 * Turn resource text into a validated outline (docs/05). Order: cache lookup →
 * provider → schema validation with ONE retry → persist to cache + record the
 * run. Throws AiError if validation still fails (worker marks the resource
 * failed, FR-4.2).
 */
export async function analyzeResource(
  resourceId: string,
  input: AnalyseInput,
): Promise<AnalyzeResult> {
  const db = getDb();
  const joined = input.chunks.map((c) => c.text).join('\n');
  const contentHash = hashContent(joined);

  // 1. Cross-user cache by content hash + prompt version (FR-4.3).
  const [hit] = await db
    .select()
    .from(tables.outlineCache)
    .where(
      and(
        eq(tables.outlineCache.contentHash, contentHash),
        eq(tables.outlineCache.promptVersion, EXTRACT_PROMPT_VERSION),
      ),
    )
    .limit(1);
  if (hit) {
    const parsed = AnalyseOutput.safeParse(hit.outlineJson);
    if (parsed.success) {
      await recordRun(resourceId, 'cache', 0, 0, 'ok');
      return { outline: parsed.data, contentHash, cached: true };
    }
    // stale/corrupt cache entry → fall through and regenerate
  }

  // 2. Provider call with one retry (FR-4.2).
  const provider = getAiProvider();
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { output, usage } = await provider.analyseResource(input);
      const parsed = AnalyseOutput.safeParse(output);
      if (!parsed.success) throw new AiError('Outline failed validation', parsed.error.format());

      await db
        .insert(tables.outlineCache)
        .values({ contentHash, promptVersion: EXTRACT_PROMPT_VERSION, outlineJson: parsed.data })
        .onConflictDoNothing();
      await recordRun(resourceId, usage.model, usage.inputTokens, usage.outputTokens, 'ok');
      return { outline: parsed.data, contentHash, cached: false };
    } catch (err) {
      lastErr = err;
    }
  }

  await recordRun(resourceId, provider.name, 0, 0, 'validation_failed');
  throw lastErr instanceof AiError
    ? lastErr
    : new AiError('Analysis failed after retry', lastErr);
}
