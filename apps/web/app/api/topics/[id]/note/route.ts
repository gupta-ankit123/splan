import { SaveNoteInput } from '@studypath/contracts';
import { study } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const PUT = route(async ({ user, req, params }) => {
  const input = await parseBody(req, SaveNoteInput);
  return study.saveNote(user.id, params.id!, input.body, input.anchorRef ?? null);
});
