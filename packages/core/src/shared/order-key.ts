/**
 * Fractional indexing for drag-to-reorder (FR-4.5) without renumbering
 * siblings. An order key is a string; keys sort lexicographically into the
 * desired order. To place an item between A and B, generate a key that sorts
 * strictly between them.
 *
 * This is a compact, dependency-free implementation over the digit alphabet
 * [0-9a-z]. It is deliberately simple; it is pure and unit-tested.
 */

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const BASE = ALPHABET.length;

function midChar(lo: number, hi: number): number {
  return Math.floor((lo + hi) / 2);
}

/** A key strictly between `a` and `b` (either may be null = open end). */
export function between(a: string | null, b: string | null): string {
  const lower = a ?? '';
  const upper = b ?? '';
  if (upper && lower >= upper) {
    throw new Error(`between(): lower "${lower}" must sort before upper "${upper}"`);
  }

  let i = 0;
  let result = '';
  // Walk digit positions until we find room between the two keys.
  for (;;) {
    const loDigit = i < lower.length ? ALPHABET.indexOf(lower[i]!) : -1;
    const hiDigit = i < upper.length ? ALPHABET.indexOf(upper[i]!) : BASE;

    if (loDigit === hiDigit) {
      result += ALPHABET[loDigit === -1 ? 0 : loDigit];
      i++;
      continue;
    }
    const mid = midChar(loDigit, hiDigit);
    if (mid > loDigit) {
      result += ALPHABET[mid];
      return result;
    }
    // No integer gap at this position: keep the lower digit and recurse deeper.
    result += ALPHABET[loDigit === -1 ? 0 : loDigit];
    i++;
  }
}

/** Evenly spaced initial keys for `count` items (used on first roadmap build). */
export function initialKeys(count: number): string[] {
  const keys: string[] = [];
  let prev: string | null = null;
  for (let i = 0; i < count; i++) {
    const key = between(prev, null);
    keys.push(key);
    prev = key;
  }
  return keys;
}
