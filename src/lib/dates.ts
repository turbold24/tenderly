/**
 * Date-only values are represented as JS Dates at midnight UTC, matching
 * Prisma's @db.Date columns.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses YYYY-MM-DD into midnight UTC. Returns null for anything else, including impossible dates. */
export function parseIsoDate(text: string): Date | null {
  const m = ISO_DATE.exec(text);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's calendar date in Ulaanbaatar, as midnight UTC. */
export function todayInUlaanbaatar(now: Date = new Date()): Date {
  // en-CA formats as YYYY-MM-DD.
  const text = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const date = parseIsoDate(text);
  if (!date) throw new Error(`Unexpected date format from Intl: ${text}`);
  return date;
}
