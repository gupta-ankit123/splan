/**
 * Seed a demo user + a starter learning path with weekday availability.
 * Idempotent: safe to run repeatedly. The resource/roadmap/plan are created
 * by using the app (add a resource → it ingests → roadmap → plan).
 */
import { sql } from 'drizzle-orm';
import { createDb } from './client.js';
import { learningPaths, pathAvailability, users } from './schema/index.js';
import { uuidv7 } from './uuid.js';
import { DEMO_DISPLAY_NAME, DEMO_EMAIL, DEMO_TIMEZONE, DEMO_USER_ID } from './demo.js';

async function main() {
  const { db, client } = createDb();
  try {
    await db
      .insert(users)
      .values({
        id: DEMO_USER_ID,
        email: DEMO_EMAIL,
        displayName: DEMO_DISPLAY_NAME,
        timezone: DEMO_TIMEZONE,
      })
      .onConflictDoNothing();

    const existing = await db.execute(
      sql`SELECT id FROM paths.learning_paths WHERE user_id = ${DEMO_USER_ID} LIMIT 1`,
    );
    if (existing.length > 0) {
      console.log('• demo path already present, skipping');
      return;
    }

    const pathId = uuidv7();
    const today = new Date().toISOString().slice(0, 10);
    await db.insert(learningPaths).values({
      id: pathId,
      userId: DEMO_USER_ID,
      name: 'System Design Interview Prep',
      goalType: 'interview',
      targetOutcome: 'Be ready for system-design interviews in 8 weeks',
      level: 'intermediate',
      depth: 'standard',
      startDate: today,
      priorityWeight: 5,
    });

    // Evenings Mon–Fri (60m) + weekend mornings (120m). Weekday 0 = Sun.
    const avail = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      id: uuidv7(),
      pathId,
      weekday,
      minutes: weekday === 0 || weekday === 6 ? 120 : 60,
    }));
    await db.insert(pathAvailability).values(avail);

    console.log(`✅ seeded demo user ${DEMO_EMAIL} and path "${pathId}"`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('❌ seed failed:', err);
  process.exit(1);
});
