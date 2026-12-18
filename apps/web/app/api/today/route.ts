import { study } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user }) => study.today(user.id, user.timezone));
