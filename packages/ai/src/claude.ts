import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { AnalyseOutput, type AnalyseInput } from '@studypath/contracts';
import { AiError, type AiProvider, type AnalyseResult } from './provider.js';
import {
  EXTRACT_PROMPT_VERSION,
  EXTRACT_SYSTEM,
  buildExtractUser,
} from './prompts/extract.v1.js';

export interface ClaudeOptions {
  apiKey?: string;
  /** Model for the reduction/analysis step (stronger). */
  model?: string;
  maxTokens?: number;
}

/**
 * Real Claude provider (ADR-0006). Uses the Messages API structured-outputs
 * feature (`messages.parse` + `zodOutputFormat`) so the response is guaranteed
 * to match AnalyseOutput — this is how we meet FR-4.2 at the source. The core
 * pipeline still re-validates and records the run.
 */
export class ClaudeAiProvider implements AiProvider {
  readonly name = 'claude';
  private client: Anthropic;
  private model: string;
  private maxTokens: number;

  constructor(opts: ClaudeOptions = {}) {
    const apiKey = opts.apiKey ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new AiError('ClaudeAiProvider requires ANTHROPIC_API_KEY');
    this.client = new Anthropic({ apiKey });
    this.model = opts.model ?? process.env.AI_MODEL_ANALYSIS ?? 'claude-sonnet-5-5';
    this.maxTokens = opts.maxTokens ?? 8192;
  }

  async analyseResource(input: AnalyseInput): Promise<AnalyseResult> {
    try {
      const response = await this.client.messages.parse({
        model: this.model,
        max_tokens: this.maxTokens,
        system: EXTRACT_SYSTEM,
        messages: [
          {
            role: 'user',
            content: buildExtractUser({
              kind: input.kind,
              title: input.title,
              chunks: input.chunks,
            }),
          },
        ],
        output_config: { format: zodOutputFormat(AnalyseOutput) },
      });

      if (response.stop_reason === 'refusal') {
        throw new AiError('Claude refused the analysis request');
      }
      const parsed = response.parsed_output;
      if (!parsed) throw new AiError('Claude returned no parseable output');

      return {
        output: parsed,
        usage: {
          model: this.model,
          promptVersion: EXTRACT_PROMPT_VERSION,
          inputTokens: response.usage?.input_tokens ?? 0,
          outputTokens: response.usage?.output_tokens ?? 0,
        },
      };
    } catch (err) {
      if (err instanceof AiError) throw err;
      throw new AiError('Claude analyseResource failed', err);
    }
  }
}
