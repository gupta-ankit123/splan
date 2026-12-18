import { resources } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => resources.getResource(user.id, params.id!));

export const DELETE = route(async ({ user, params }) => {
  await resources.deleteResource(user.id, params.id!);
  return { ok: true };
});
