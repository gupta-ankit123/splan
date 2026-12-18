import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.js';

export type Database = ReturnType<typeof createDb>['db'];

const DEFAULT_URL = 'postgresql://studypath:studypath@localhost:5432/studypath';

export function createDb(url = process.env.DATABASE_URL ?? DEFAULT_URL) {
  const client = postgres(url, { max: 10 });
  const db = drizzle(client, { schema });
  return { db, client };
}

/**
 * Process-wide singleton for the app/worker. Tests create their own ephemeral
 * instances via createDb() against a disposable schema.
 */
let singleton: Database | undefined;
export function getDb(): Database {
  if (!singleton) singleton = createDb().db;
  return singleton;
}

export { schema };
