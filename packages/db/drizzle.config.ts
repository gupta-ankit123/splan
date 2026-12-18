import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://studypath:studypath@localhost:5432/studypath',
  },
  // We manage multiple Postgres schemas; let drizzle-kit see them all.
  schemaFilter: ['platform', 'paths', 'resources', 'analysis', 'scheduling', 'study'],
  verbose: true,
  strict: true,
});
