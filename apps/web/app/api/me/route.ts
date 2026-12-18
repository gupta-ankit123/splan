import { route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(async ({ user }) => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  timezone: user.timezone,
}));
