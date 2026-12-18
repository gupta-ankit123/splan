import { study } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, params }) => {
  await study.reopenTask(user.id, params.id!);
  return { ok: true };
});
