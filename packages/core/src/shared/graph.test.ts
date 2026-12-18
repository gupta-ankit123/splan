import { describe, expect, it } from 'vitest';
import { detectCycle, topologicalOrder } from './graph.js';

describe('detectCycle', () => {
  it('returns null for an acyclic graph', () => {
    expect(detectCycle(['a', 'b', 'c'], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }])).toBeNull();
  });

  it('finds a direct cycle (FR-4.6)', () => {
    const cycle = detectCycle(
      ['a', 'b', 'c'],
      [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }],
    );
    expect(cycle).not.toBeNull();
    expect(cycle!.length).toBeGreaterThanOrEqual(3);
  });

  it('finds a self-loop', () => {
    expect(detectCycle(['a'], [{ from: 'a', to: 'a' }])).not.toBeNull();
  });
});

describe('topologicalOrder', () => {
  it('places dependencies before dependents', () => {
    // a requires b; b requires c  ⇒  c, b, a
    const order = topologicalOrder(
      ['a', 'b', 'c'],
      [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
      (id) => id,
    );
    expect(order).toEqual(['c', 'b', 'a']);
  });

  it('breaks ties deterministically by the tiebreak key', () => {
    const order = topologicalOrder(['x', 'y', 'z'], [], (id) => ({ x: '2', y: '1', z: '3' })[id]!);
    expect(order).toEqual(['y', 'x', 'z']);
  });

  it('throws on a cycle', () => {
    expect(() =>
      topologicalOrder(['a', 'b'], [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }], (id) => id),
    ).toThrow(/cycle/);
  });
});
