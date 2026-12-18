'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Roadmap, RoadmapTopic } from '@studypath/contracts';
import { api } from '@/lib/client';

interface Node extends RoadmapTopic {
  children: Node[];
}

function buildTree(topics: RoadmapTopic[]): Node[] {
  const byId = new Map<string, Node>();
  for (const t of topics) byId.set(t.id, { ...t, children: [] });
  const roots: Node[] = [];
  for (const t of topics) {
    const node = byId.get(t.id)!;
    if (t.parentId && byId.has(t.parentId)) byId.get(t.parentId)!.children.push(node);
    else roots.push(node);
  }
  const sortByKey = (a: Node, b: Node) => (a.orderKey < b.orderKey ? -1 : 1);
  const sortRec = (nodes: Node[]) => {
    nodes.sort(sortByKey);
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

export function RoadmapPanel({
  pathId,
  tick,
  onChanged,
}: {
  pathId: string;
  tick: number;
  onChanged: () => void;
}) {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRoadmap(await api<Roadmap>(`/api/paths/${pathId}/roadmap`));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [pathId]);

  useEffect(() => {
    void load();
  }, [load, tick]);

  async function act(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      await load();
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const update = (id: string, patch: Record<string, unknown>) =>
    act(() => api(`/api/topics/${id}`, { method: 'PATCH', body: patch }));
  const del = (id: string) => act(() => api(`/api/topics/${id}`, { method: 'DELETE' }));
  const addTopic = (parentId: string | null) => {
    const title = prompt(parentId ? 'New subtopic title:' : 'New topic title:');
    if (!title) return;
    void act(() => api('/api/topics', { method: 'POST', body: { pathId, parentId, title } }));
  };

  const move = (siblings: Node[], index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= siblings.length) return;
    const ids = siblings.map((s) => s.id);
    [ids[index], ids[j]] = [ids[j]!, ids[index]!];
    void act(() => api(`/api/paths/${pathId}/topics/reorder`, { method: 'POST', body: { orderedIds: ids, parentId: siblings[0]!.parentId } }));
  };

  const topics = roadmap?.topics ?? [];
  const tree = buildTree(topics);
  const totalMin = topics
    .filter((t) => t.status === 'pending')
    .reduce((n, t) => n + t.estimateMinutes, 0);

  const renderNode = (node: Node, siblings: Node[], index: number, depth: number) => (
    <div key={node.id}>
      <div className={`topic depth-${Math.min(depth, 2)} ${node.status}`}>
        <div style={{ flex: 1 }}>
          <div className="row" style={{ gap: 6 }}>
            <strong>{node.title}</strong>
            {node.aiGenerated && <span className="badge badge-ai">AI</span>}
            <span className="badge">{node.difficulty}</span>
            <span className="badge">{node.estimateMinutes}m</span>
            {node.prerequisiteIds.length > 0 && (
              <span className="badge">{node.prerequisiteIds.length} prereq</span>
            )}
          </div>
          {node.sources.length > 0 && (
            <div className="small muted">
              from {node.sources.map((s) => s.resourceTitle ?? 'source').join(', ')}
            </div>
          )}
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className="btn-sm" title="Move up" onClick={() => move(siblings, index, -1)}>
            ↑
          </button>
          <button className="btn-sm" title="Move down" onClick={() => move(siblings, index, 1)}>
            ↓
          </button>
          <select
            className="btn-sm"
            value={node.status}
            onChange={(e) => update(node.id, { status: e.target.value })}
            title="Status"
          >
            <option value="pending">To do</option>
            <option value="known">Known</option>
            <option value="skipped">Skip</option>
          </select>
          <button
            className="btn-sm"
            onClick={() => {
              const title = prompt('Rename topic:', node.title);
              if (title) update(node.id, { title });
            }}
          >
            Rename
          </button>
          <button className="btn-sm" onClick={() => addTopic(node.id)}>
            + Sub
          </button>
          <button className="btn-sm btn-danger" onClick={() => del(node.id)}>
            ✕
          </button>
        </div>
      </div>
      {node.children.map((c, i) => renderNode(c, node.children, i, depth + 1))}
    </div>
  );

  return (
    <div className="card">
      <div className="spread">
        <h2>Roadmap</h2>
        <button className="btn-sm" onClick={() => addTopic(null)}>
          + Topic
        </button>
      </div>
      {error && <div className="notice notice-error">{error}</div>}

      {topics.length === 0 ? (
        <p className="muted small">
          No topics yet. Add a resource above — once it is read, its topics appear here, fully
          editable.
        </p>
      ) : (
        <>
          <p className="small muted" style={{ marginTop: -4 }}>
            {topics.length} topics · ~{Math.round(totalMin / 60)}h of study remaining · everything
            below is editable (AI suggestions are labelled).
          </p>
          <div>{tree.map((n, i) => renderNode(n, tree, i, 0))}</div>
        </>
      )}
    </div>
  );
}
