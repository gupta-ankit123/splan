import { CompleteTaskInput } from '@studypath/contracts';
import { study } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, req, params }) => {
  const { rating } = await parseBody(req, CompleteTaskInput);
  await study.completeTask(user.id, params.id!, rating);
  return { ok: true };
});
