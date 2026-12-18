import { scheduling } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const POST = route(({ user, params }) =>
  scheduling.regenerate(user.id, params.id!, user.timezone),
);
