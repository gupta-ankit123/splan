import { eq } from 'drizzle-orm';
import { getDb, tables, DEMO_TIMEZONE, DEMO_USER_ID } from '@studypath/db';

/**
 * MVP auth seam (ADR-0005). In production this resolves the session user from
 * the OIDC/Keycloak session; here it returns the seeded demo user so the whole
 * app is usable offline. The rest of the system only ever sees `{ id, timezone }`.
 */
export interface SessionUser {
  id: string;
  timezone: string;
  email: string | null;
  displayName: string | null;
}

export async function getCurrentUser(): Promise<SessionUser> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(tables.users)
    .where(eq(tables.users.id, DEMO_USER_ID))
    .limit(1);
  if (row) {
    return {
      id: row.id,
      timezone: row.timezone,
      email: row.email,
      displayName: row.displayName,
    };
  }
  // Not seeded yet — still let the UI render.
  return { id: DEMO_USER_ID, timezone: DEMO_TIMEZONE, email: null, displayName: 'Demo Learner' };
}
