'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Path } from '@studypath/contracts';
import { api } from '@/lib/client';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function NewPathForm() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [name, setName] = useState('');
  const [goalType, setGoalType] = useState('general');
  const [level, setLevel] = useState('beginner');
  const [depth, setDepth] = useState('standard');
  const [startDate, setStartDate] = useState(today);
  const [deadline, setDeadline] = useState('');
  // minutes per weekday; sensible default: 60 on weekdays
  const [minutes, setMinutes] = useState<number[]>([0, 60, 60, 60, 60, 60, 0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const path = await api<Path>('/api/paths', {
        method: 'POST',
        body: {
          name,
          goalType,
          level,
          depth,
          startDate,
          deadline: deadline || undefined,
        },
      });
      await api(`/api/paths/${path.id}/availability`, {
        method: 'PUT',
        body: { perWeekday: minutes.map((m, weekday) => ({ weekday, minutes: m })) },
      });
      router.push(`/paths/${path.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      {error && <div className="notice notice-error">{error}</div>}

      <div className="field">
        <label>Path name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. System Design Interview Prep"
          required
        />
      </div>

      <div className="row">
        <div style={{ flex: 1 }}>
          <label>Goal</label>
          <select value={goalType} onChange={(e) => setGoalType(e.target.value)}>
            <option value="general">General learning</option>
            <option value="interview">Interview</option>
            <option value="exam">Exam</option>
            <option value="project">Project</option>
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <label>Current level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <label>Depth</label>
          <select value={depth} onChange={(e) => setDepth(e.target.value)}>
            <option value="overview">Overview</option>
            <option value="standard">Standard</option>
            <option value="deep">Deep</option>
          </select>
        </div>
      </div>

      <div className="row">
        <div style={{ flex: 1 }}>
          <label>Start date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label>Deadline (optional)</label>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label>Weekly availability (minutes per day)</label>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {WEEKDAYS.map((d, i) => (
            <div key={d} style={{ width: 92 }}>
              <div className="small muted" style={{ marginBottom: 2 }}>
                {d}
              </div>
              <input
                type="number"
                min={0}
                max={1440}
                value={minutes[i]}
                onChange={(e) => {
                  const next = [...minutes];
                  next[i] = Number(e.target.value) || 0;
                  setMinutes(next);
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="row">
        <button type="submit" className="btn-primary" disabled={busy || !name}>
          {busy ? 'Creating…' : 'Create path'}
        </button>
      </div>
    </form>
  );
}
