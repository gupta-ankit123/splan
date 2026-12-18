import { UpdateTopicInput } from '@studypath/contracts';
import { analysis } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const PATCH = route(async ({ user, req, params }) => {
  const patch = await parseBody(req, UpdateTopicInput);
  await analysis.updateTopic(user.id, params.id!, patch);
  return { ok: true };
});

export const DELETE = route(async ({ user, params }) => {
  await analysis.deleteTopic(user.id, params.id!);
  return { ok: true };
});
