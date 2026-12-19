'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { PlanRun, Task } from '@studypath/contracts';
import { api } from '@/lib/client';

export function PlanPanel({ pathId, tick }: { pathId: string; tick: number }) {
  const [plan, setPlan] = useState<PlanRun | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [raw, t] = await Promise.all([
      api<PlanRun | { planRun: PlanRun } | null>(`/api/paths/${pathId}/plan`),
      api<Task[]>(`/api/paths/${pathId}/tasks`),
    ]);
    // Tolerate either a PlanRun or a { planRun, tasks } wrapper.
    const normalized =
      raw && typeof raw === 'object' && 'planRun' in raw ? raw.planRun : (raw as PlanRun | null);
    setPlan(normalized ?? null);
    setTasks(Array.isArray(t) ? t : []);
  }, [pathId]);

  useEffect(() => {
    void load().catch((e) => setError((e as Error).message));
  }, [load, tick]);

  async function generate(regen: boolean) {
    setBusy(true);
    setError(null);
    try {
      const path = regen
        ? `/api/paths/${pathId}/plan/regenerate`
        : `/api/paths/${pathId}/plan`;
      await api(path, { method: 'POST', body: {} });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const byDate = new Map<string, Task[]>();
  for (const t of [...tasks].sort((a, b) => (a.scheduledDate < b.scheduledDate ? -1 : a.seq - b.seq))) {
    const arr = byDate.get(t.scheduledDate) ?? [];
    arr.push(t);
    byDate.set(t.scheduledDate, arr);
  }

  return (
    <div className="card">
      <div className="spread">
        <h2>Schedule</h2>
        <div className="row">
          <button className="btn-primary" onClick={() => generate(false)} disabled={busy}>
            {busy ? 'Planning…' : plan ? 'Rebuild plan' : 'Generate plan'}
          </button>
          {plan && (
            <button className="btn-sm" onClick={() => generate(true)} disabled={busy} title="Re-plan remaining work, keeping completed tasks">
              Re-plan remaining
            </button>
          )}
        </div>
      </div>
      {error && <div className="notice notice-error">{error}</div>}

      {!plan ? (
        <p className="muted small">
          Once your roadmap looks right, generate a day-by-day schedule from your weekly
          availability.
        </p>
      ) : (
        <>
          {plan.feasible ? (
            <div className="notice" style={{ borderColor: 'var(--success)', color: 'var(--success)' }}>
              Fits your schedule — finishes by {plan.horizonEnd}.
            </div>
          ) : (
            <div className="notice notice-warn">
              <strong>Tight fit:</strong> about {plan.overflowMinutes ?? 0} min fall past your
              deadline.
              <ul style={{ margin: '6px 0 0 18px' }}>
                {(plan.report ?? []).map((o, i) => (
                  <li key={i}>{o.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="stack" style={{ marginTop: 12 }}>
            {[...byDate.entries()].slice(0, 30).map(([date, dayTasks]) => (
              <div key={date}>
                <h3 style={{ marginBottom: 4 }}>{date}</h3>
                <ul className="clean">
                  {dayTasks.map((t) => (
                    <li key={t.id} className="spread">
                      <span>
                        {t.status === 'completed' ? '✓ ' : t.status === 'skipped' ? '⤫ ' : ''}
                        {t.title}
                      </span>
                      <span className="row">
                        <span className="small muted">{t.estimateMinutes}m</span>
                        <Link href={`/study/${t.id}`} className="btn-sm">
                          Study
                        </Link>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
