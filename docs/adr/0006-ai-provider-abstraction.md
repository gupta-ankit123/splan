# 0006 — AI provider abstraction with a deterministic mock
**Status:** Accepted
**Date:** 2026-12-19

## Context
Claude is the only paid dependency (PRD §12). We need outputs that are
validated, cached, prompt-versioned and traceable (§10), and we want dev/CI to
run without a key or cost, and tests to be deterministic.

## Decision
Define an **`AiProvider` interface** (`analyseResource`) with three
implementations:
- `claude` — `@anthropic-ai/sdk`, model-routed (Haiku for mapping, Sonnet for
  reduction).
- `mock` — deterministic from a hash of the input; no network, no cost.
- `auto` — Claude when `ANTHROPIC_API_KEY` is present, else mock.

All outputs pass a Zod schema (`contracts`) before use; runs are recorded in
`analysis_runs` with model + prompt version; results cached by content hash.

## Consequences
- App runs fully offline/free; CI never calls Claude.
- Tests are deterministic and fast.
- Swapping/adding a provider (or model) touches only this package.
- Prompt changes are versioned and naturally bust their cache slice.

## Alternatives considered
- **Call Claude directly from callers:** scatters prompts, blocks offline dev,
  makes tests flaky/costly.
- **No mock:** every test needs a key and spends money — rejected.
