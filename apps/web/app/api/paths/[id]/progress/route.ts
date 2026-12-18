import { progress } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) =>
  progress.summary(user.id, params.id!, user.timezone),
);
