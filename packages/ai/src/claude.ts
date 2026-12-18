import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { AnalyseOutput, type AnalyseInput } from '@studypath/contracts';
import { AiError, type AiProvider, type AnalyseResult } from './provider.js';
import {
  EXTRACT_PROMPT_VERSION,
  EXTRACT_SYSTEM,
  buildExtractUser,
} from './prompts/extract.v1.js';

export interface ClaudeOptions {
  apiKey?: string;
  model?: string;
  maxTokens?: number;
}

/**
 * JSON Schema handed to the Messages API structured-outputs feature. The API
 * guarantees the response matches this shape; we then re-validate with the
 * canonical zod `AnalyseOutput` (defense in depth, and the authoritative
 * contract). Kept in step with packages/contracts/src/analysis.ts.
 */
const ANALYSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    resourceTitle: { type: 'string' },
    topics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          ref: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'string' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          estimateMinutes: { type: 'integer' },
          parentRef: { type: ['string', 'null'] },
          prerequisiteRefs: { type: 'array', items: { type: 'string' } },
          sourceRange: {
            type: 'object',
            properties: {
              unit: { type: 'string', enum: ['seconds', 'chars', 'pages'] },
              start: { type: 'integer' },
              end: { type: 'integer' },
            },
            required: ['unit', 'start', 'end'],
            additionalProperties: false,
          },
        },
        required: ['ref', 'title', 'difficulty', 'estimateMinutes', 'parentRef', 'prerequisiteRefs'],
        additionalProperties: false,
      },
    },
  },
  required: ['topics'],
  additionalProperties: false,
} as const;

/**
 * Real Claude provider (ADR-0006). Uses the Messages API structured-outputs
 * feature so the response is guaranteed-parseable JSON (FR-4.2 at the source).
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
        output_config: { format: jsonSchemaOutputFormat(ANALYSE_JSON_SCHEMA) },
      });

      if (response.stop_reason === 'refusal') {
        throw new AiError('Claude refused the analysis request');
      }

      // Authoritative validation against the canonical contract.
      const result = AnalyseOutput.safeParse(response.parsed_output);
      if (!result.success) {
        throw new AiError('Claude output failed AnalyseOutput validation', result.error.format());
      }

      return {
        output: result.data,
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
