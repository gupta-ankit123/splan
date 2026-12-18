import { AddResourceInput } from '@studypath/contracts';
import { resources } from '@studypath/core';
import { created, parseBody, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(({ user, params }) => resources.listResources(user.id, params.id!));

export const POST = route(async ({ user, req, params }) => {
  const input = await parseBody(req, AddResourceInput);
  const resource = await resources.addResource(user.id, params.id!, input);
  return created(resource, 202); // ingestion runs in the background
});
