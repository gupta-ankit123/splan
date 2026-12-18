import { CreatePathInput } from '@studypath/contracts';
import { paths } from '@studypath/core';
import { created, parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user }) => paths.listPaths(user.id, user.timezone));

export const POST = route(async ({ user, req }) => {
  const input = await parseBody(req, CreatePathInput);
  const path = await paths.createPath(user.id, input);
  return created(path);
});
