import Link from 'next/link';
import { study } from '@studypath/core';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function TodayPage() {
  const user = await getCurrentUser();
  const tasks = await study.today(user.id, user.timezone);

  return (
    <>
      <h1>Today</h1>
      <p className="muted">What to study now, across all your paths. Overdue first.</p>

      <div className="card" style={{ marginTop: 16 }}>
        {tasks.length === 0 ? (
          <p className="muted small">
            Nothing due. Generate a schedule on a path, or enjoy the day off.
          </p>
        ) : (
          <ul className="clean">
            {tasks.map((t) => (
              <li key={t.taskId} className="spread">
                <div>
                  <div>
                    {t.overdue && <span className="badge badge-overdue">overdue</span>} {t.title}
                  </div>
                  <div className="small muted">
                    {t.pathName} · {t.scheduledDate} · {t.estimateMinutes}m
                  </div>
                </div>
                <Link href={`/study/${t.taskId}`} className="btn btn-primary btn-sm">
                  Start
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
