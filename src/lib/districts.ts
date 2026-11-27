/**
 * Ulaanbaatar's nine districts. The site covers the city; a district appears
 * with data once projects are imported for it, so "active" is never stored
 * here. `code` is the prefix of that district's project IDs (BZD-2026-001)
 * and the value of the Projects sheet's district_code column; `slug` is the
 * code in lower case, for addresses.
 *
 * khorooCount: the district table on Mongolian Wikipedia
 * (mn.wikipedia.org/wiki/Дүүрэг, read 2026-11-26). The nine add up to 204,
 * the city's reported total, and split 189 central / 15 outlying as the
 * city reports. Not from an official per-district list; replace when one is
 * at hand.
 */
import { CITY_PATH } from "./provinces";
import { STEP_PARAM } from "./steps";

export type District = { code: string; slug: string; name: string; short: string; khorooCount: number };

const district = (code: string, name: string, short: string, khorooCount: number): District => ({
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

export const DISTRICT_CODES: readonly string[] = DISTRICTS.map((d) => d.code);

const BY_CODE = new Map(DISTRICTS.map((d) => [d.code, d]));

/** By code or slug, in any letter case. */
export function getDistrict(codeOrSlug: string): District | undefined {
  return BY_CODE.get(codeOrSlug.toUpperCase());
}

/** The district a project ID names in its first part: "BZD-2026-001" → BZD. */
export function districtFromProjectId(id: string): District | undefined {
  return getDistrict(id.split(/[-_]/, 1)[0] ?? "");
}

/** "Баянзүрх дүүрэг", or the city's name when no district is given. */
export function scopeLabel(d?: District): string {
  return d ? `${d.name} дүүрэг` : "Улаанбаатар хот";
}

/** Where a district's pages live. */
export function districtPath(d: District, path = ""): string {
  return `/duureg/${d.slug}${path}`;
}

/** The address of a page at the given scope: the district's own, or the city-wide one. */
export function scopePath(d: District | undefined, path: string): string {
  return d ? districtPath(d, path) : path;
}

/** The district a pathname is inside ("/duureg/bzd/tusul" → Баянзүрх), if any. */
export function districtFromPath(pathname: string): District | undefined {
  const slug = /^\/duureg\/([^/]+)/.exec(pathname)?.[1];
  return slug ? getDistrict(slug) : undefined;
}

/** The list pages that exist at both scopes. */
const SCOPED_PAGES: readonly string[] = ["/tusul", "/gazriin-zurag", "/niiluulegch", "/burdel", "/dutuu"];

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
export function switchScopePath(pathname: string, to: District | undefined, search = ""): string {
  const from = districtFromPath(pathname);
  if (pathname === "/") return to ? districtPath(to) : CITY_PATH;
  if (from?.code === to?.code) return pathname;
  const rest = from ? pathname.slice(districtPath(from).length) : pathname;
  const page = rest === "/argachlal" ? "/burdel" : rest;
  if (!SCOPED_PAGES.includes(page)) return to ? districtPath(to) : CITY_PATH;
  const step = page === "/tusul" ? new URLSearchParams(search).get(STEP_PARAM) : null;
  return scopePath(to, page) + (step ? `?${STEP_PARAM}=${encodeURIComponent(step)}` : "");
}
