import { ReorderInput } from '@studypath/contracts';
import { analysis } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, req, params }) => {
  const input = await parseBody(req, ReorderInput);
  await analysis.reorder(user.id, params.id!, input.orderedIds);
  return { ok: true };
});
