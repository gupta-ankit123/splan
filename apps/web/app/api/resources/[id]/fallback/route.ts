import { FallbackTextInput } from '@studypath/contracts';
import { resources } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(async ({ user, req, params }) => {
  const { text } = await parseBody(req, FallbackTextInput);
  return resources.applyFallbackText(user.id, params.id!, text);
});
