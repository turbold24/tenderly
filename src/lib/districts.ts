/**
 * Ulaanbaatar's nine districts. The site covers the city; a district appears
 * with data once projects are imported for it, so "active" is never stored
 * here. `code` is the prefix of that district's project IDs (BZD-2026-001)
 * and the value of the Projects sheet's district_code column; `slug` is the
 * code in lower case, for addresses.
 */
export type District = { code: string; slug: string; name: string; short: string };

const district = (code: string, name: string, short: string): District => ({ code, slug: code.toLowerCase(), name, short });

export const DISTRICTS: readonly District[] = [
  district("BZD", "Баянзүрх", "БЗД"),
  district("SBD", "Сүхбаатар", "СБД"),
  district("CHD", "Чингэлтэй", "ЧД"),
  district("BGD", "Баянгол", "БГД"),
  district("HUD", "Хан-Уул", "ХУД"),
  district("SHD", "Сонгинохайрхан", "СХД"),
  district("ND", "Налайх", "НД"),
  district("BND", "Багануур", "БНД"),
  district("BHD", "Багахангай", "БХД"),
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
