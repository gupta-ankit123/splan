import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DomainError, paths } from '@studypath/core';
import { getCurrentUser } from '@/lib/auth';
import { PathWorkspace } from '@/components/PathWorkspace';

export const dynamic = 'force-dynamic';

export default async function PathPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();

  let path;
  try {
    path = await paths.getPath(user.id, id);
  } catch (err) {
    if (err instanceof DomainError && err.code === 'NOT_FOUND') notFound();
    throw err;
  }

  return (
    <>
      <div className="small muted" style={{ marginBottom: 6 }}>
        <Link href="/">← Dashboard</Link>
      </div>
      <div className="spread" style={{ marginBottom: 4 }}>
        <h1>{path.name}</h1>
        {path.status !== 'active' && <span className="badge">{path.status}</span>}
      </div>
      <p className="muted small">
        {path.goalType} · {path.level} · {path.depth} · starts {path.startDate}
        {path.deadline ? ` · deadline ${path.deadline}` : ''}
      </p>

      <PathWorkspace pathId={path.id} />
    </>
  );
}
