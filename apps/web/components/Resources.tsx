'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resource } from '@studypath/contracts';
import { api } from '@/lib/client';

const STATUS_LABEL: Record<string, string> = {
  pending: 'queued',
  fetching: 'fetching…',
  extracting: 'extracting…',
  analyzing: 'analyzing…',
  ready: 'ready',
  failed: 'failed',
};

export function Resources({ pathId, onChanged }: { pathId: string; onChanged: () => void }) {
  const [list, setList] = useState<Resource[]>([]);
  const [kind, setKind] = useState('youtube');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prevReady = useRef(0);

  const load = useCallback(async () => {
    const data = await api<Resource[]>(`/api/paths/${pathId}/resources`);
    setList(data);
    const ready = data.filter((r) => r.status === 'ready').length;
    if (ready !== prevReady.current) {
      prevReady.current = ready;
      onChanged(); // roadmap likely changed
    }
  }, [pathId, onChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  // Poll while anything is still ingesting (FR-3.5 live status).
  useEffect(() => {
    const ingesting = list.some((r) => !['ready', 'failed'].includes(r.status));
    if (!ingesting) return;
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [list, load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body =
        kind === 'text'
          ? { kind, text }
          : kind === 'pdf'
            ? { kind, storageKey: 'unsupported' }
            : { kind, url };
      await api(`/api/paths/${pathId}/resources`, { method: 'POST', body });
      setUrl('');
      setText('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await api(`/api/resources/${id}`, { method: 'DELETE' });
    await load();
    onChanged();
  }

  async function sendFallback(id: string) {
    const t = prompt('Paste the text or transcript for this resource:');
    if (!t) return;
    await api(`/api/resources/${id}/fallback`, { method: 'POST', body: { text: t } });
    await load();
  }

  return (
    <div className="card">
      <h2>Resources</h2>
      <p className="small muted" style={{ marginTop: -6 }}>
        Add what you want to learn from. We read each one and build the roadmap.
      </p>

      <form onSubmit={add} className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ width: 130 }}>
          <label>Type</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="youtube">YouTube</option>
            <option value="article">Article</option>
            <option value="text">Pasted text</option>
          </select>
        </div>
        {kind === 'text' ? (
          <div style={{ flex: 1, minWidth: 260 }}>
            <label>Text / syllabus</label>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste notes, a syllabus, or a transcript…" />
          </div>
        ) : (
          <div style={{ flex: 1, minWidth: 260 }}>
            <label>URL</label>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          </div>
        )}
        <button type="submit" className="btn-primary" disabled={busy || (kind === 'text' ? !text : !url)}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </form>
      {error && (
        <div className="notice notice-error" style={{ marginTop: 10 }}>
          {error}
        </div>
      )}

      <ul className="clean" style={{ marginTop: 12 }}>
        {list.length === 0 && <li className="muted small">No resources yet.</li>}
        {list.map((r) => (
          <li key={r.id}>
            <div className="spread">
              <div>
                <div>{r.title ?? r.sourceUrl ?? `${r.kind} resource`}</div>
                <div className="small muted">
                  {r.kind}
                  {r.sourceUrl ? ` · ${r.sourceUrl}` : ''}
                </div>
                {r.status === 'failed' && r.failureReason && (
                  <div className="small" style={{ color: 'var(--danger)', marginTop: 4 }}>
                    {r.failureReason}
                  </div>
                )}
              </div>
              <div className="row">
                <span
                  className={`badge ${r.status === 'ready' ? 'badge-ready' : ''} ${
                    r.status === 'failed' ? 'badge-failed' : ''
                  }`}
                >
                  {STATUS_LABEL[r.status] ?? r.status}
                </span>
                {r.status === 'failed' && (
                  <button className="btn-sm" onClick={() => sendFallback(r.id)}>
                    Paste text
                  </button>
                )}
                <button className="btn-sm btn-danger" onClick={() => remove(r.id)}>
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
