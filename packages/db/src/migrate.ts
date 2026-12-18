/**
 * Minimal, dependency-light migrator: applies every `*.sql` file in
 * `packages/db/drizzle/` in filename order, once, tracking applied files in
 * `platform.schema_migrations`.
 *
 * Why not `drizzle-kit migrate` for the MVP? It needs generated migration
 * bundles + a meta journal; this keeps the baseline as plain, reviewable SQL
 * (PRD §12 "SQL migrations"). Future schema changes can still be produced with
 * `pnpm db:generate` (drizzle-kit) and dropped into this folder.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, '..', 'drizzle');
const url = process.env.DATABASE_URL ?? 'postgresql://studypath:studypath@localhost:5432/studypath';

async function main() {
  const sql = postgres(url, { max: 1 });
  try {
    await sql.unsafe('CREATE SCHEMA IF NOT EXISTS platform');
    await sql.unsafe(`CREATE TABLE IF NOT EXISTS platform.schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    const applied = new Set(
      (await sql`SELECT name FROM platform.schema_migrations`).map((r) => r.name as string),
    );

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`• skip   ${file}`);
        continue;
      }
      const ddl = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
      console.log(`▶ apply  ${file}`);
      await sql.begin(async (tx) => {
        await tx.unsafe(ddl);
        await tx`INSERT INTO platform.schema_migrations (name) VALUES (${file})`;
      });
    }
    console.log('✅ migrations up to date');
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error('❌ migration failed:', err);
  process.exit(1);
});
