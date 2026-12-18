import { MoveTaskInput } from '@studypath/contracts';
import { scheduling } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const PATCH = route(async ({ user, req, params }) => {
  const { scheduledDate } = await parseBody(req, MoveTaskInput);
  return scheduling.moveTask(user.id, params.id!, scheduledDate);
});
