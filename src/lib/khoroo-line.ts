/**
 * A project's khoroo(s) in one line for a list row or card: "8, 12-р хороо"
 * when they were read from its name, the recorded names otherwise, and
 * `unknown` when there is none.
 * Kept apart from lib/khoroo.ts so a browser bundle does not pull in the boundary file.
 */
export function khorooLine(p: { khoroos: { name: string }[]; khorooFromName: boolean }, unknown: string): string {
  if (p.khoroos.length === 0) return unknown;
  return p.khorooFromName
    ? `${p.khoroos.map((k) => k.name.replace(/-р хороо$/, "")).join(", ")}-р хороо`
    : p.khoroos.map((k) => k.name).join(", ");
}
