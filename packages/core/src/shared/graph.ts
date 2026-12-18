/**
 * Pure directed-graph helpers used by prerequisite validation (FR-4.6) and the
 * scheduler's ordering (FR-5.1). Dependency edge `from → to` means "`from`
 * requires `to`", so `to` must come before `from`.
 */

export interface Edge {
  from: string;
  to: string;
}

/**
 * Return a cycle as a list of node ids if the graph has one, else null.
 * Used to reject prerequisite cycles before they are saved.
 */
export function detectCycle(nodes: string[], edges: Edge[]): string[] | null {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n, []);
  for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from)!.push(e.to);
  }

  const WHITE = 0,
    GRAY = 1,
    BLACK = 2;
  const color = new Map<string, number>();
  for (const n of adj.keys()) color.set(n, WHITE);
  const stack: string[] = [];

  function dfs(u: string): string[] | null {
    color.set(u, GRAY);
    stack.push(u);
    for (const v of adj.get(u) ?? []) {
      if (color.get(v) === GRAY) {
        // Found a back edge: extract the cycle from the stack.
        const idx = stack.indexOf(v);
        return [...stack.slice(idx), v];
      }
      if (color.get(v) === WHITE) {
        const found = dfs(v);
        if (found) return found;
      }
    }
    color.set(u, BLACK);
    stack.pop();
    return null;
  }

  for (const n of adj.keys()) {
    if (color.get(n) === WHITE) {
      const found = dfs(n);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Topological order: dependencies (`to`) before dependents (`from`). Ties are
 * broken by `tiebreak` (ascending), so the output is deterministic and follows
 * the roadmap order the user sees. Throws if the graph has a cycle.
 */
export function topologicalOrder(
  nodes: string[],
  edges: Edge[],
  tiebreak: (id: string) => string | number,
): string[] {
  const indeg = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    indeg.set(n, 0);
    adj.set(n, []);
  }
  for (const e of edges) {
    // `from requires to` ⇒ edge to → from in scheduling order.
    if (!adj.has(e.to)) continue;
    if (!indeg.has(e.from)) continue;
    adj.get(e.to)!.push(e.from);
    indeg.set(e.from, (indeg.get(e.from) ?? 0) + 1);
  }

  // Deterministic ready set, ordered by tiebreak.
  const ready = nodes.filter((n) => (indeg.get(n) ?? 0) === 0);
  const byTiebreak = (a: string, b: string) => {
    const ta = tiebreak(a);
    const tb = tiebreak(b);
    return ta < tb ? -1 : ta > tb ? 1 : 0;
  };
  ready.sort(byTiebreak);

  const order: string[] = [];
  while (ready.length > 0) {
    const u = ready.shift()!;
    order.push(u);
    for (const v of adj.get(u) ?? []) {
      indeg.set(v, (indeg.get(v) ?? 0) - 1);
      if (indeg.get(v) === 0) {
        // Insert keeping the ready list sorted.
        const i = ready.findIndex((r) => byTiebreak(v, r) < 0);
        if (i === -1) ready.push(v);
        else ready.splice(i, 0, v);
      }
    }
  }

  if (order.length !== nodes.length) {
    throw new Error('topologicalOrder: graph has a cycle');
  }
  return order;
}
