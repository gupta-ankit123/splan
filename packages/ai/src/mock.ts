import type { AnalyseInput, AnalyseOutput, Difficulty, ExtractedTopic } from '@studypath/contracts';
import type { AiProvider, AnalyseResult } from './provider.js';
import { EXTRACT_PROMPT_VERSION } from './prompts/extract.v1.js';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];

/** Tiny deterministic hash → small positive int. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Pull plausible topic titles out of the text, deterministically. */
function deriveTitles(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const headings = lines
    .map((l) => l.replace(/^#+\s*/, '').replace(/^\d+[.)]\s*/, '').replace(/^[-*]\s*/, ''))
    .filter((l) => l.length >= 3 && l.length <= 80)
    // Prefer heading-like lines: short, title-ish, not full sentences.
    .filter((l, i, arr) => arr.indexOf(l) === i)
    .filter((l) => !/[.!?]$/.test(l) || /^#/.test(l));

  const picked = (headings.length >= 3 ? headings : lines).slice(0, 12);
  if (picked.length > 0) return picked.map((l) => l.slice(0, 80));
  return ['Introduction', 'Core concepts', 'Practice'];
}

export class MockAiProvider implements AiProvider {
  readonly name = 'mock';

  async analyseResource(input: AnalyseInput): Promise<AnalyseResult> {
    const joined = input.chunks.map((c) => c.text).join('\n');
    const titles = deriveTitles(joined);

    const topics: ExtractedTopic[] = titles.map((title, i) => {
      const h = hash(title + i);
      const est = 15 + (h % 6) * 10; // 15..65 min, deterministic
      const topic: ExtractedTopic = {
        ref: `t${i + 1}`,
        title,
        summary: `Covers "${title}".`,
        difficulty: DIFFS[i % DIFFS.length]!,
        estimateMinutes: est,
        parentRef: null,
        prerequisiteRefs: i === 0 ? [] : [`t${i}`],
      };
      // Attach a source range from the first chunk that has one, spread across.
      const withRange = input.chunks.find((c) => c.range);
      if (withRange?.range) {
        const span = Math.max(1, Math.floor((withRange.range.end - withRange.range.start) / titles.length));
        topic.sourceRange = {
          unit: withRange.range.unit,
          start: withRange.range.start + span * i,
          end: withRange.range.start + span * (i + 1),
        };
      }
      return topic;
    });

    const output: AnalyseOutput = {
      resourceTitle: input.title ?? titles[0],
      topics,
    };

    return {
      output,
      usage: {
        model: 'mock',
        promptVersion: EXTRACT_PROMPT_VERSION,
        inputTokens: Math.ceil(joined.length / 4),
        outputTokens: topics.length * 20,
      },
    };
  }
}
