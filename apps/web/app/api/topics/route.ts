import { AddTopicInput } from '@studypath/contracts';
import { analysis } from '@studypath/core';
import { created, parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, req }) => {
  const input = await parseBody(req, AddTopicInput);
  const topic = await analysis.addTopic(user.id, input);
  return created(topic);
});
