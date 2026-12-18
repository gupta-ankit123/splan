import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DomainError, study } from '@studypath/core';
import { getCurrentUser } from '@/lib/auth';
import { StudyScreen } from '@/components/StudyScreen';

export const dynamic = 'force-dynamic';

export default async function StudyPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  const user = await getCurrentUser();

  let payload;
  try {
    payload = await study.getStudyPayload(user.id, taskId);
  } catch (err) {
    if (err instanceof DomainError && err.code === 'NOT_FOUND') notFound();
    throw err;
  }

  return (
    <>
      <div className="small muted" style={{ marginBottom: 6 }}>
        <Link href="/today">← Today</Link>
      </div>
      <StudyScreen payload={payload} />
    </>
  );
}
