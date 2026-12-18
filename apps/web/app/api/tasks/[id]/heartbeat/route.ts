import { HeartbeatInput } from '@studypath/contracts';
import { study } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, req, params }) => {
  const { seconds } = await parseBody(req, HeartbeatInput);
  await study.addHeartbeat(user.id, params.id!, seconds, user.timezone);
  return { ok: true };
});
