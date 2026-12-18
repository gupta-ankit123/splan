import { UpdatePathInput } from '@studypath/contracts';
import { paths } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => paths.getPath(user.id, params.id!));

export const PATCH = route(async ({ user, req, params }) => {
  const patch = await parseBody(req, UpdatePathInput);
  return paths.updatePath(user.id, params.id!, patch);
});
