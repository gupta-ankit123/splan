import { analysis } from '@studypath/core';
import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => analysis.getRoadmap(user.id, params.id!));
