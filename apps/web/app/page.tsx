import Link from 'next/link';
import { paths } from '@studypath/core';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const list = await paths.listPaths(user.id, user.timezone);

  return (
    <>
      <div className="spread" style={{ marginBottom: 18 }}>
        <div>
          <h1>Your paths</h1>
          <p className="muted">Everything you are learning, in one place.</p>
        </div>
        <Link href="/paths/new" className="btn btn-primary">
          + New path
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <h2>Start your first path</h2>
          <p className="muted">
            Add a goal and your own resources — videos, articles, PDFs or pasted notes — and
            StudyPath builds an editable roadmap and a day-by-day schedule.
          </p>
          <Link href="/paths/new" className="btn btn-primary">
            Create a path
          </Link>
        </div>
      ) : (
        <div className="grid">
          {list.map((p) => (
            <Link key={p.id} href={`/paths/${p.id}`} className="card" style={{ display: 'block' }}>
              <div className="spread">
                <h2 style={{ marginBottom: 2 }}>{p.name}</h2>
                {p.status !== 'active' && <span className="badge">{p.status}</span>}
              </div>
              <p className="small muted" style={{ marginTop: 0 }}>
                {p.resourceCount} resource{p.resourceCount === 1 ? '' : 's'} ·{' '}
                {p.streakDays}-day streak · {p.weeklyMinutes} min this week
              </p>
              <div className="progress" style={{ margin: '10px 0 6px' }}>
                <span style={{ width: `${p.progressPercent}%` }} />
              </div>
              <div className="small muted">
                {p.progressPercent}% complete
                {p.nextTask ? ` · next: ${p.nextTask.title}` : ''}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
