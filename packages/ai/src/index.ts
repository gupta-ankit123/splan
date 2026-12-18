import { ClaudeAiProvider } from './claude.js';
import { MockAiProvider } from './mock.js';
import type { AiProvider } from './provider.js';

export * from './provider.js';
export { MockAiProvider } from './mock.js';
export { ClaudeAiProvider } from './claude.js';
export { EXTRACT_PROMPT_VERSION } from './prompts/extract.v1.js';

/**
 * Select the provider from env (ADR-0006):
 *   AI_PROVIDER=auto  → claude if ANTHROPIC_API_KEY set, else mock (default)
 *   AI_PROVIDER=claude
 *   AI_PROVIDER=mock
 */
export function createAiProvider(): AiProvider {
  const mode = (process.env.AI_PROVIDER ?? 'auto').toLowerCase();
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);

  if (mode === 'mock') return new MockAiProvider();
  if (mode === 'claude') return new ClaudeAiProvider();
  // auto
  return hasKey ? new ClaudeAiProvider() : new MockAiProvider();
}

let singleton: AiProvider | undefined;
export function getAiProvider(): AiProvider {
  if (!singleton) singleton = createAiProvider();
  return singleton;
}
