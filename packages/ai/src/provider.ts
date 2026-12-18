import type { AnalyseInput, AnalyseOutput } from '@studypath/contracts';

export interface AiUsage {
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
}

export interface AnalyseResult {
  output: AnalyseOutput;
  usage: AiUsage;
}

/**
 * The single seam between StudyPath and any LLM (ADR-0006). Implementations:
 * `claude`, `mock`. Callers depend only on this interface.
 *
 * The provider is responsible only for producing a candidate outline. Schema
 * validation, caching and run-recording live in core/analysis.
 */
export interface AiProvider {
  readonly name: string;
  analyseResource(input: AnalyseInput): Promise<AnalyseResult>;
}

export class AiError extends Error {
  readonly reason?: unknown;
  constructor(message: string, reason?: unknown) {
    super(message);
    this.name = 'AiError';
    this.reason = reason;
  }
}
