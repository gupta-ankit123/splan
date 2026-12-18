import { SetPrerequisitesInput } from '@studypath/contracts';
import { analysis } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const PUT = route(async ({ user, req, params }) => {
  const { requires } = await parseBody(req, SetPrerequisitesInput);
  await analysis.setPrerequisites(user.id, params.id!, requires);
  return { ok: true };
});
