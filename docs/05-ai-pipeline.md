# 05 — AI pipeline

The AI layer lives in `@studypath/ai` and does one job: **turn a resource's text
into a validated, structured outline** (topics, subtopics, difficulty,
prerequisites, time estimates, source ranges — FR-4.1). Everything about it is
built around the PRD's trust rules (§10): outputs are labelled, editable,
schema-validated, cached, and recorded with the model + prompt version that
produced them.

## Provider abstraction (ADR-0006)

```ts
interface AiProvider {
  analyseResource(input: AnalyseInput): Promise<AnalyseOutput>;
}
```

- `claude` — real calls via `@anthropic-ai/sdk`.
- `mock` — deterministic: hashes the input, emits a stable plausible outline. No
  network, no key, no cost. Used in tests, CI, and local dev without a key.
- `auto` (default) — `claude` if `ANTHROPIC_API_KEY` is set, else `mock`.

Callers depend only on the interface, so the app runs end-to-end offline and
tests are fast and free.

## Model routing (PRD §12)

| Step | Model (env) | Why |
| ---- | ----------- | --- |
| Per-chunk topic mapping | `AI_MODEL_MAPPING` (Haiku) | Cheap, high volume |
| Outline reduction / merge | `AI_MODEL_ANALYSIS` (Sonnet) | Stronger reasoning, low volume |
| Embeddings (Phase 2) | open-source model | Claude has none (open question #4) |

Model ids come from the Claude API docs — verify current ids there before
changing defaults; do not hardcode from memory.

## Pipeline stages

```
resource text (chunks)
  → [map]    per chunk → candidate topics w/ source ranges        (Haiku, batched)
  → [reduce] merge candidates → one ordered outline + prereqs     (Sonnet)
  → [validate] Zod schema check                                   (no model)
       ├─ ok → persist (analysis module), status=ready
       └─ fail → retry once → still fail → status=failed, visible (FR-4.2)
```

### Chunking

`packages/core/src/analysis/chunk.ts` — pure function. Splits extracted text on
semantic boundaries (headings, transcript cues, paragraphs) into chunks under a
token budget with small overlaps, preserving each chunk's **source range**
(timestamp range for YouTube; page/char range for PDF/article) so topics can
point back to exactly where they are taught (FR-4.4, FR-6.2).

### Validation (FR-4.2)

Every model output is parsed by a Zod schema in `@studypath/contracts`
(`AnalyseOutputSchema`). On failure: retry once with a repair instruction; if it
still fails, mark the resource `failed` with a readable reason — we never persist
unvalidated AI output. Target: ≥ 95% pass first try (success metric).

## Caching (FR-4.3)

Analysis is cached by **content hash + prompt version**:

- `resources.content_hash` = SHA-256 of normalised extracted text.
- `analysis.outline_cache(content_hash, prompt_version) → outline_json`.
- Identical content (e.g. the same popular video analysed by two users) reuses
  the cached outline — no second LLM call. The cache is cross-user because it
  stores derived structure, not user data.

## Prompt versioning & governance (PRD §10)

- Prompts live in `packages/ai/src/prompts/` as versioned strings
  (`extract.v1.ts`). The active version is a constant.
- Every run writes an `analysis_runs` row: `model`, `prompt_version`,
  input/output tokens, cost estimate, status. So any output can be traced and
  regenerated, and cost is measurable per resource (success metric / §11).
- Bumping a prompt version invalidates its cache slice naturally (different key).

## Cost controls (PRD NFR Cost, risk "LLM cost grows")

- Content-hash cache (above) — the biggest lever.
- Cheap model for the high-volume mapping step.
- `AI_DAILY_TOKEN_BUDGET_PER_USER` hard cap; exceeding it returns `429` and the
  resource stays queued, not failed.
- Token budget per resource; oversized inputs are truncated with a note.

## Safety of AI output

AI-generated topics/estimates/quizzes are **labelled** (`topics.ai_generated`),
always editable (FR-4.5), and regenerable (FR-4.7). The user's edits win — a
regenerate never clobbers a topic the user has edited without confirmation.
Estimates are shown as estimates (principle 6).
