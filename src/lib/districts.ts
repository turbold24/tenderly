/**
 * Ulaanbaatar's nine districts, and with them the 21 aimags: the units a
 * project can belong to. A unit appears with data once projects are imported
 * for it, so "active" is never stored here. `code` is the prefix of that district's project IDs (BZD-2026-001)
 * and the value of the Projects sheet's district_code column; `slug` is the
 * code in lower case, for addresses.
 *
 * khorooCount: the district table on Mongolian Wikipedia
 * (mn.wikipedia.org/wiki/Дүүрэг, read 2026-11-26). The nine add up to 204,
 * the city's reported total, and split 189 central / 15 outlying as the
 * city reports. Not from an official per-district list; replace when one is
 * at hand.
 */
import { CAPITAL_SLUG, CITY_PATH, PROVINCES, provincePath } from "./provinces";
import { STEP_PARAM } from "./steps";

/**
 * Where a project is: one of the capital's districts or an aimag. Both are
 * "units" and share one shape, so a page can be given either. An aimag has no
 * khoroos (khorooCount 0); its slug is its province's (lib/provinces.ts).
 */
export type Unit = { kind: "district" | "aimag"; code: string; slug: string; name: string; short: string; khorooCount: number };

/** A unit of kind "district". Kept as a name of its own: most of the site still deals in districts. */
export type District = Unit;

const district = (code: string, name: string, short: string, khorooCount: number): District => ({
  kind: "district",
  code,
  slug: code.toLowerCase(),
  name,
  short,
  khorooCount,
});

export const DISTRICTS: readonly District[] = [
  district("BZD", "Баянзүрх", "БЗД", 43),
  district("SBD", "Сүхбаатар", "СБД", 20),
  district("CHD", "Чингэлтэй", "ЧД", 24),
  district("BGD", "Баянгол", "БГД", 34),
  district("HUD", "Хан-Уул", "ХУД", 25),
  district("SHD", "Сонгинохайрхан", "СХД", 43),
  district("ND", "Налайх", "НД", 8),
  district("BND", "Багануур", "БНД", 5),
  district("BHD", "Багахангай", "БХД", 2),
];

/** The capital's districts only. A query for "Ulaanbaatar" is a query for these codes. */
export const DISTRICT_CODES: readonly string[] = DISTRICTS.map((d) => d.code);

/** The 21 aimags, in the order of lib/provinces.ts. */
export const AIMAGS: readonly Unit[] = PROVINCES.flatMap((p) =>
  p.code === null || p.short === null ? [] : [{ kind: "aimag" as const, code: p.code, slug: p.slug, name: p.name, short: p.short, khorooCount: 0 }],
);

/** Everything a project can belong to. */
export const UNITS: readonly Unit[] = [...DISTRICTS, ...AIMAGS];
export const UNIT_CODES: readonly string[] = UNITS.map((u) => u.code);

const BY_CODE = new Map(UNITS.map((u) => [u.code, u]));
const BY_SLUG = new Map(UNITS.map((u) => [u.slug, u]));

/** A district or an aimag, by code or slug, in any letter case. */
export function getUnit(codeOrSlug: string): Unit | undefined {
  return BY_CODE.get(codeOrSlug.toUpperCase()) ?? BY_SLUG.get(codeOrSlug.toLowerCase());
}

/** A district only, by code or slug, in any letter case. */
export function getDistrict(codeOrSlug: string): District | undefined {
  const unit = getUnit(codeOrSlug);
  return unit?.kind === "district" ? unit : undefined;
}

/** The unit a project ID names in its first part: "BZD-2026-001" → Баянзүрх, "ARK-2026-001" → Архангай. */
export function unitFromProjectId(id: string): Unit | undefined {
  return BY_CODE.get((id.split(/[-_]/, 1)[0] ?? "").toUpperCase());
}

/** The same, for a district's ID only. */
export function districtFromProjectId(id: string): District | undefined {
  const unit = unitFromProjectId(id);
  return unit?.kind === "district" ? unit : undefined;
}

/** "Баянзүрх дүүрэг", "Архангай аймаг". */
export function unitLabel(u: Unit): string {
  return `${u.name} ${u.kind === "aimag" ? "аймаг" : "дүүрэг"}`;
}

/** The same in the genitive: "Баянзүрх дүүргийн", "Архангай аймгийн". */
export function unitGenitive(u: Unit): string {
  return `${u.name} ${u.kind === "aimag" ? "аймгийн" : "дүүргийн"}`;
}

/** The unit's label, or the city's name when no unit is given. */
export function scopeLabel(u?: Unit): string {
  return u ? unitLabel(u) : "Улаанбаатар хот";
}

/** Where a unit's pages live: /duureg/bzd, /aimag/arkhangai. */
export function unitPath(u: Unit, path = ""): string {
  return u.kind === "aimag" ? `${provincePath(u.slug)}${path}` : `/duureg/${u.slug}${path}`;
}

/** Where a district's pages live. */
export const districtPath = unitPath;

/** The address of a page at the given scope: the unit's own, or the city-wide one. */
export function scopePath(u: Unit | undefined, path: string): string {
  return u ? unitPath(u, path) : path;
}

/**
 * The unit a pathname is inside ("/duureg/bzd/tusul" → Баянзүрх,
 * "/aimag/arkhangai" → Архангай), if any. The capital's own overview,
 * /aimag/ulaanbaatar, is the city scope: no unit.
 */
export function unitFromPath(pathname: string): Unit | undefined {
  const match = /^\/(duureg|aimag)\/([^/]+)/.exec(pathname);
  if (!match || match[2] === CAPITAL_SLUG) return undefined;
  const unit = getUnit(match[2]!);
  return unit && (unit.kind === "aimag") === (match[1] === "aimag") ? unit : undefined;
}

export const districtFromPath = unitFromPath;

/** The list pages that exist at both scopes. An aimag has no map page. */
const SCOPED_PAGES: readonly string[] = ["/tusul", "/gazriin-zurag", "/niiluulegch", "/burdel", "/dutuu"];
const hasPage = (u: Unit | undefined, page: string) => SCOPED_PAGES.includes(page) && !(u?.kind === "aimag" && page === "/gazriin-zurag");
/**
 * Where the scope switcher goes from `pathname`: the same list page at the
 * new scope, else that scope's overview (the city's is CITY_PATH; "/" is the
 * national home, above both scopes, and from it every choice opens an
 * overview). The methodology page is
 * city-wide only, so from it a district opens its data-coverage page, as the
 * header's "Өгөгдлийн тухай" does. Choosing the scope one is already in
 * changes nothing. `search` is the current query string: between two project
 * lists its step filter (`?alkham=`) is carried over.
 */
export function switchScopePath(pathname: string, to: Unit | undefined, search = ""): string {
  const from = unitFromPath(pathname);
  if (pathname === "/") return to ? unitPath(to) : CITY_PATH;
  if (from?.code === to?.code) return pathname;
  const rest = from ? pathname.slice(unitPath(from).length) : pathname;
  const page = rest === "/argachlal" ? "/burdel" : rest;
  if (!hasPage(to, page)) return to ? unitPath(to) : CITY_PATH;
  const step = page === "/tusul" ? new URLSearchParams(search).get(STEP_PARAM) : null;
  return scopePath(to, page) + (step ? `?${STEP_PARAM}=${encodeURIComponent(step)}` : "");
}
