/**
 * The header search: one flat index of projects, suppliers and tender codes,
 * built on the server (/khailt.json) and matched in the browser. Pure: no
 * database access and no Node-only imports, so the browser can load it.
 */
export type SearchKind = "project" | "supplier" | "tender";

export type SearchEntry = {
  kind: SearchKind;
  /** The line shown: a project's name, a supplier's name, a tender's code. */
  label: string;
  /** The second line: project number and district, register number, the tender's project. */
  detail: string;
  href: string;
  /** Everything the entry is found by, already folded. */
  terms: string[];
};

export const SEARCH_KINDS: readonly SearchKind[] = ["project", "supplier", "tender"];

/** Lower case (Mongolian rules), punctuation-insensitive spacing: "  ХХК  " → "ххк". */
export function foldSearch(text: string): string {
  return text.toLocaleLowerCase("mn").replace(/\s+/g, " ").trim();
}

export type SearchSource = {
  projects: { slug: string; id: string; name: string; districtName: string | null; /** The unit is an aimag, not a district. */ aimag?: boolean }[];
  suppliers: { slug: string; names: string[]; register: string | null }[];
  tenders: { tenderCode: string | null; project: { slug: string; name: string } }[];
};

export function buildSearchIndex({ projects, suppliers, tenders }: SearchSource): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const p of projects) {
    entries.push({
      kind: "project",
      label: p.name,
      detail: [p.id, p.districtName ? `${p.districtName} ${p.aimag ? "аймаг" : "дүүрэг"}` : null].filter(Boolean).join(" · "),
      href: `/tusul/${p.slug}`,
      terms: [p.name, p.id].map(foldSearch),
    });
  }
  for (const s of suppliers) {
    const name = s.names[0];
    if (!name) continue;
    entries.push({
      kind: "supplier",
      label: name,
      detail: s.register ? `РД ${s.register}` : "Регистрийн дугааргүй",
      href: `/niiluulegch/${s.slug}`,
      terms: [...s.names, s.register ?? ""].map(foldSearch).filter(Boolean),
    });
  }
  // A code repeats across lots and re-announcements: one entry per code and project.
  const seen = new Set<string>();
  for (const t of tenders) {
    const code = t.tenderCode?.trim();
    if (!code) continue;
    const key = `${foldSearch(code)}\n${t.project.slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ kind: "tender", label: code, detail: t.project.name, href: `/tusul/${t.project.slug}#tender`, terms: [foldSearch(code)] });
  }
  return entries;
}

/**
 * The entries every word of the query is found in, best first: a term that
 * starts with the query, then a word that starts with it, then the rest.
 * The index order is kept inside each rank. At most `perKind` of each kind.
 */
export function searchEntries(entries: readonly SearchEntry[], query: string, perKind = 5): Record<SearchKind, SearchEntry[]> {
  const result: Record<SearchKind, SearchEntry[]> = { project: [], supplier: [], tender: [] };
  const q = foldSearch(query);
  if (q === "") return result;
  const words = q.split(" ");
  const rank = (e: SearchEntry) => {
    if (!words.every((w) => e.terms.some((t) => t.includes(w)))) return -1;
    if (e.terms.some((t) => t.startsWith(q))) return 0;
    return e.terms.some((t) => t.includes(` ${q}`)) ? 1 : 2;
  };
  const ranked = entries.map((entry) => ({ entry, rank: rank(entry) })).filter((r) => r.rank >= 0);
  ranked.sort((a, b) => a.rank - b.rank);
  for (const { entry } of ranked) {
    if (result[entry.kind].length < perKind) result[entry.kind].push(entry);
  }
  return result;
}
