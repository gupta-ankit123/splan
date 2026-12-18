/**
 * Prompt version "extract.v1" (FR-4.1). Changing the wording MUST bump the
 * version string — it is recorded on every run and keys the outline cache, so a
 * bump naturally invalidates stale cached outlines (docs/05-ai-pipeline.md).
 */
export const EXTRACT_PROMPT_VERSION = 'extract.v1';

export const EXTRACT_SYSTEM = `You are StudyPath's curriculum analyst. You read ONE learning resource and
produce a structured outline a scheduler can turn into a study plan.

Rules:
- Return ONLY what the resource actually teaches. Do not invent topics it does
  not cover.
- Order topics the way a learner should study them.
- Give each topic a short, specific title and an honest time estimate in minutes
  for a learner at the stated level. Estimates are estimates.
- Express prerequisites BETWEEN topics in this resource using their "ref" ids.
- When a topic maps to a part of the resource, include its sourceRange
  (seconds for video; character offsets for text).
- Output MUST be valid JSON matching the provided schema. No prose, no markdown.`;

export function buildExtractUser(input: {
  kind: string;
  title?: string;
  level?: string;
  chunks: { seq: number; text: string; range?: unknown }[];
}): string {
  const header = `Resource kind: ${input.kind}\nResource title: ${input.title ?? '(unknown)'}\nLearner level: ${input.level ?? 'beginner'}`;
  const body = input.chunks
    .map((c) => `--- chunk ${c.seq}${c.range ? ` range=${JSON.stringify(c.range)}` : ''} ---\n${c.text}`)
    .join('\n\n');
  return `${header}\n\nResource content follows. Produce the outline.\n\n${body}`;
}

/** JSON shape description handed to the model (kept in sync with AnalyseOutput). */
export const EXTRACT_SCHEMA_HINT = `{
  "resourceTitle": "string (optional)",
  "topics": [
    {
      "ref": "string unique within this output",
      "title": "string",
      "summary": "string (optional)",
      "difficulty": "easy | medium | hard",
      "estimateMinutes": integer,
      "parentRef": "ref of parent topic or null",
      "prerequisiteRefs": ["ref", ...],
      "sourceRange": { "unit": "seconds|chars|pages", "start": int, "end": int } (optional)
    }
  ]
}`;
