import { AvailabilityInput } from '@studypath/contracts';
import { paths } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => paths.getAvailability(user.id, params.id!));

export const PUT = route(async ({ user, req, params }) => {
  const input = await parseBody(req, AvailabilityInput);
  await paths.setAvailability(user.id, params.id!, input);
  return { ok: true };
});
