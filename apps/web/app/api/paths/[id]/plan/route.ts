import { PlanParams } from '@studypath/contracts';
import { scheduling } from '@studypath/core';
import { parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => scheduling.getLatestPlan(user.id, params.id!));

export const POST = route(async ({ user, req, params }) => {
  const body = await req
    .json()
    .catch(() => ({}));
  const parsed = PlanParams.parse(body ?? {});
  return scheduling.generatePlan(user.id, params.id!, parsed);
});
