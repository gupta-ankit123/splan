'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { StudyView } from '@studypath/contracts';
import { api } from '@/lib/client';

function youtubeEmbedSrc(id: string, start?: number | null, end?: number | null): string {
  const p = new URLSearchParams();
  if (start != null) p.set('start', String(Math.floor(start)));
  if (end != null) p.set('end', String(Math.ceil(end)));
  p.set('rel', '0');
  return `https://www.youtube-nocookie.com/embed/${id}?${p.toString()}`;
}

export function StudyScreen({ payload }: { payload: StudyView }) {
  const router = useRouter();
  const [note, setNote] = useState(payload.note?.body ?? '');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(payload.secondsStudied);
  const [status, setStatus] = useState(payload.task.status);
  const [error, setError] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topicId = payload.topic.id;
  const taskId = payload.task.id;

  // Debounced autosave of the note (FR-6.3).
  useEffect(() => {
    if (note === (payload.note?.body ?? '')) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await api(`/api/topics/${topicId}/note`, { method: 'PUT', body: { body: note } });
        setSavedAt(new Date().toLocaleTimeString());
      } catch (err) {
        setError((err as Error).message);
      }
    }, 800);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [note, topicId, payload.note?.body]);

  // Heartbeat time tracking while the tab is visible (FR-6.4).
  useEffect(() => {
    if (status === 'completed' || status === 'skipped') return;
    const INTERVAL = 20;
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        await api(`/api/tasks/${taskId}/heartbeat`, { method: 'POST', body: { seconds: INTERVAL } });
        setSeconds((s) => s + INTERVAL);
      } catch {
        /* ignore transient heartbeat errors */
      }
    }, INTERVAL * 1000);
    return () => clearInterval(t);
  }, [taskId, status]);

  async function complete(rating: 'easy' | 'right' | 'hard') {
    try {
      await api(`/api/tasks/${taskId}/complete`, { method: 'POST', body: { rating } });
      router.push('/today');
    } catch (err) {
      setError((err as Error).message);
    }
  }
  async function skip() {
    await api(`/api/tasks/${taskId}/skip`, { method: 'POST' });
    router.push('/today');
  }
  async function reopen() {
    await api(`/api/tasks/${taskId}/reopen`, { method: 'POST' });
    setStatus('scheduled');
  }

  const r = payload.resource;
  const mins = Math.floor(seconds / 60);

  return (
    <>
      <h1>{payload.task.title}</h1>
      <p className="muted small">
        {payload.topic.title} · est {payload.task.estimateMinutes}m · studied {mins}m{' '}
        {status !== 'scheduled' && <span className="badge">{status}</span>}
      </p>
      {error && <div className="notice notice-error">{error}</div>}

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        <div className="card">
          {r?.embed?.provider === 'youtube' && r.embed.youtubeId ? (
            <div className="embed">
              <iframe
                src={youtubeEmbedSrc(r.embed.youtubeId, r.embed.startSeconds, r.embed.endSeconds)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title="video"
              />
            </div>
          ) : r?.kind === 'article' && r.sourceUrl ? (
            <div>
              <p className="muted small">This is an external article. Open it, then mark done.</p>
              <a className="btn btn-primary" href={r.sourceUrl} target="_blank" rel="noreferrer">
                Open article ↗
              </a>
            </div>
          ) : (
            <p className="muted small">
              {r ? 'This resource has no embeddable player.' : 'No resource attached to this task.'}
            </p>
          )}
          {payload.topic.summary && (
            <p className="small muted" style={{ marginTop: 12 }}>
              {payload.topic.summary}
            </p>
          )}
        </div>

        <div className="card">
          <div className="spread">
            <h3>Notes</h3>
            <span className="small muted">{savedAt ? `saved ${savedAt}` : 'autosaves'}</span>
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Jot down what you learn…"
            style={{ minHeight: 220 }}
          />
        </div>
      </div>

      <div className="card">
        {status === 'completed' || status === 'skipped' ? (
          <div className="row">
            <span className="muted">This task is {status}.</span>
            <button onClick={reopen}>Reopen</button>
          </div>
        ) : (
          <div className="spread">
            <div className="row">
              <span className="muted small">How did it go?</span>
              <button onClick={() => complete('easy')}>Easy ✓</button>
              <button className="btn-primary" onClick={() => complete('right')}>
                Just right ✓
              </button>
              <button onClick={() => complete('hard')}>Hard ✓</button>
            </div>
            <button className="btn-sm" onClick={skip}>
              Skip
            </button>
          </div>
        )}
      </div>
    </>
  );
}
