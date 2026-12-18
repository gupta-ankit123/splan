import type { SourceRange } from '@studypath/contracts';

export interface Chunk {
  seq: number;
  text: string;
  range?: SourceRange;
}

export interface ChunkOptions {
  /** approximate max characters per chunk (~4 chars/token) */
  maxChars?: number;
  /** characters of overlap carried between adjacent chunks */
  overlapChars?: number;
  /** total source span, so each chunk gets a proportional range */
  totalRange?: SourceRange;
}

/**
 * Split extracted text into analysis chunks (docs/05). Pure and deterministic:
 * splits on paragraph boundaries, packs paragraphs up to `maxChars`, and (when
 * a `totalRange` is given) assigns each chunk a proportional slice of the
 * source range so topics can point back to where they are taught (FR-4.4).
 */
export function chunkText(text: string, opts: ChunkOptions = {}): Chunk[] {
  const maxChars = opts.maxChars ?? 8000;
  const overlapChars = opts.overlapChars ?? 200;

  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length === 0) return [];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  const rawChunks: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if (buf.length > 0 && buf.length + p.length + 2 > maxChars) {
      rawChunks.push(buf);
      // carry a small overlap tail for context continuity
      buf = overlapChars > 0 ? buf.slice(-overlapChars) + '\n\n' + p : p;
    } else {
      buf = buf.length > 0 ? `${buf}\n\n${p}` : p;
    }
    // A single oversized paragraph is hard-split.
    while (buf.length > maxChars) {
      rawChunks.push(buf.slice(0, maxChars));
      buf = buf.slice(maxChars - overlapChars);
    }
  }
  if (buf.trim().length > 0) rawChunks.push(buf);

  const totalLen = rawChunks.reduce((n, c) => n + c.length, 0) || 1;
  let consumed = 0;
  return rawChunks.map((c, i) => {
    const chunk: Chunk = { seq: i, text: c };
    if (opts.totalRange) {
      const span = opts.totalRange.end - opts.totalRange.start;
      const start = opts.totalRange.start + Math.round((consumed / totalLen) * span);
      consumed += c.length;
      const end = opts.totalRange.start + Math.round((consumed / totalLen) * span);
      chunk.range = { unit: opts.totalRange.unit, start, end };
    }
    return chunk;
  });
}
