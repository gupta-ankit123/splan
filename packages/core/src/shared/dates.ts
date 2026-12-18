import type { LocalDate, Weekday } from '@studypath/contracts';

/**
 * Timezone-aware date helpers. "Today" is defined in the user's timezone
 * (docs/02 invariant 4), never the server clock.
 */

/** The user's current local date (YYYY-MM-DD) in their IANA timezone. */
export function todayInTz(timezone: string, now = new Date()): LocalDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now);
}

/** Weekday (0=Sun..6=Sat) of a LocalDate, computed stably at UTC noon. */
export function weekdayOf(date: LocalDate): Weekday {
  const d = new Date(`${date}T12:00:00Z`);
  return d.getUTCDay() as Weekday;
}

/** Add n days to a LocalDate. */
export function addDays(date: LocalDate, n: number): LocalDate {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** a < b, a === b, a > b → -1, 0, 1 (lexicographic works for ISO dates). */
export function compareDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Inclusive day difference b - a. */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  const da = Date.parse(`${a}T00:00:00Z`);
  const db = Date.parse(`${b}T00:00:00Z`);
  return Math.round((db - da) / 86_400_000);
}

/** Monday-based start of the ISO week containing `date`. */
export function startOfWeek(date: LocalDate): LocalDate {
  const wd = weekdayOf(date); // 0=Sun..6=Sat
  const backToMonday = (wd + 6) % 7; // Mon=0
  return addDays(date, -backToMonday);
}
