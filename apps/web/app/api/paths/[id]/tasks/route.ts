import { scheduling } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => scheduling.listTasks(user.id, params.id!));
