import { describe, expect, it } from 'vitest';
import { between, initialKeys } from './order-key.js';

describe('order-key (fractional index)', () => {
  it('generates increasing initial keys', () => {
    const keys = initialKeys(5);
    const sorted = [...keys].sort();
    expect(keys).toEqual(sorted);
    expect(new Set(keys).size).toBe(5);
  });

  it('places a key strictly between two neighbours', () => {
    const keys = initialKeys(3);
    const mid = between(keys[0]!, keys[1]!);
    expect(keys[0]! < mid).toBe(true);
    expect(mid < keys[1]!).toBe(true);
  });

  it('supports repeated insertion between the same pair', () => {
    let lo = 'a';
    const hi = 'b';
    for (let i = 0; i < 20; i++) {
      const k = between(lo, hi);
      expect(lo < k).toBe(true);
      expect(k < hi).toBe(true);
      lo = k;
    }
  });

  it('rejects an inverted range', () => {
    expect(() => between('z', 'a')).toThrow();
  });
});
