import { describe, expect, it } from 'vitest';
import { chunkText } from './chunk.js';

describe('chunkText', () => {
  it('returns no chunks for empty input', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   \n  ')).toEqual([]);
  });

  it('keeps small text as a single chunk', () => {
    const chunks = chunkText('Para one.\n\nPara two.');
    expect(chunks).toHaveLength(1);
    expect(chunks[0]!.seq).toBe(0);
  });

  it('splits large text into multiple chunks', () => {
    const para = 'x'.repeat(500);
    const text = Array.from({ length: 50 }, () => para).join('\n\n');
    const chunks = chunkText(text, { maxChars: 2000, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.text.length <= 2000)).toBe(true);
  });

  it('assigns proportional source ranges that partition the span', () => {
    const para = 'word '.repeat(200);
    const text = Array.from({ length: 10 }, () => para.trim()).join('\n\n');
    const chunks = chunkText(text, {
      maxChars: 1000,
      overlapChars: 0,
      totalRange: { unit: 'seconds', start: 0, end: 1000 },
    });
    expect(chunks[0]!.range!.start).toBe(0);
    expect(chunks[chunks.length - 1]!.range!.end).toBe(1000);
  });
});
