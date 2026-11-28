import { describe, expect, it } from "vitest";
import { inScope, scopeOf, scopeUnit } from "@/lib/data/queries";
import {
  AIMAGS,
  DISTRICTS,
  DISTRICT_CODES,
  UNITS,
  UNIT_CODES,
  districtFromProjectId,
  getDistrict,
  getUnit,
  scopeLabel,
  scopePath,
  switchScopePath,
  unitFromPath,
  unitFromProjectId,
  unitGenitive,
  unitPath,
} from "@/lib/districts";
import { CAPITAL_SLUG, CITY_PATH, PROVINCES } from "@/lib/provinces";

const ARK = getUnit("ARK")!;
const BZD = getUnit("BZD")!;

describe("units: districts and aimags", () => {
  it("lists the nine districts and one unit per aimag", () => {
    expect(DISTRICTS).toHaveLength(9);
    expect(AIMAGS).toHaveLength(PROVINCES.length - 1);
    expect(AIMAGS.map((a) => a.slug)).toEqual(PROVINCES.filter((p) => p.slug !== CAPITAL_SLUG).map((p) => p.slug));
    expect(UNITS).toHaveLength(30);
    expect(AIMAGS.every((a) => a.kind === "aimag" && a.khorooCount === 0)).toBe(true);
    expect(DISTRICTS.every((d) => d.kind === "district")).toBe(true);
  });

  it("gives every unit a code and a slug no other unit has", () => {
    expect(new Set(UNIT_CODES).size).toBe(30);
    expect(new Set(UNITS.map((u) => u.slug)).size).toBe(30);
    for (const code of UNIT_CODES) expect(code).toMatch(/^[A-Z]{2,3}$/);
    // A slug must never read as another unit's code, or an address could mean two places.
    for (const u of UNITS) expect(getUnit(u.slug)).toBe(u);
    for (const u of UNITS) expect(getUnit(u.code)).toBe(u);
  });

  it("keeps the district list the capital's own", () => {
    expect(DISTRICT_CODES).toEqual(["BZD", "SBD", "CHD", "BGD", "HUD", "SHD", "ND", "BND", "BHD"]);
    expect(getDistrict("ARK")).toBeUndefined();
    expect(getDistrict("arkhangai")).toBeUndefined();
    expect(getDistrict("bzd")).toBe(BZD);
    // Сүхбаатар is a district and an aimag: two units, two codes.
    expect(getUnit("SBD")!.kind).toBe("district");
    expect(getUnit("sukhbaatar")!.kind).toBe("aimag");
  });

  it("reads a unit from a project ID's first part", () => {
    expect(unitFromProjectId("ARK-2026-001")).toBe(ARK);
    expect(unitFromProjectId("bzd_2026_001")).toBe(BZD);
    expect(unitFromProjectId("SAMPLE-P001")).toBeUndefined();
    // A slug is not a prefix.
    expect(unitFromProjectId("arkhangai-2026-001")).toBeUndefined();
    expect(districtFromProjectId("ARK-2026-001")).toBeUndefined();
  });

  it("labels and addresses each by its kind", () => {
    expect(scopeLabel(ARK)).toBe("Архангай аймаг");
    expect(scopeLabel(BZD)).toBe("Баянзүрх дүүрэг");
    expect(scopeLabel()).toBe("Улаанбаатар хот");
    expect(unitGenitive(ARK)).toBe("Архангай аймгийн");
    expect(unitPath(ARK)).toBe("/aimag/arkhangai");
    expect(unitPath(ARK, "/tusul")).toBe("/aimag/arkhangai/tusul");
    expect(unitPath(BZD, "/tusul")).toBe("/duureg/bzd/tusul");
    expect(scopePath(undefined, "/tusul")).toBe("/tusul");
  });

  it("finds the unit an address is inside; the capital's overview is the city, not a unit", () => {
    expect(unitFromPath("/aimag/arkhangai/tusul")).toBe(ARK);
    expect(unitFromPath("/duureg/bzd")).toBe(BZD);
    expect(unitFromPath(CITY_PATH)).toBeUndefined();
    expect(unitFromPath("/tusul")).toBeUndefined();
    // A district is not under /aimag, nor an aimag under /duureg.
    expect(unitFromPath("/aimag/bzd")).toBeUndefined();
    expect(unitFromPath("/duureg/arkhangai")).toBeUndefined();
  });

  it("switches scope between a district, an aimag and the city", () => {
    expect(switchScopePath("/duureg/bzd/tusul", ARK)).toBe("/aimag/arkhangai/tusul");
    expect(switchScopePath("/aimag/arkhangai/niiluulegch", BZD)).toBe("/duureg/bzd/niiluulegch");
    expect(switchScopePath("/aimag/arkhangai/dutuu", undefined)).toBe("/dutuu");
    // An aimag has no map page: its overview instead.
    expect(switchScopePath("/duureg/bzd/gazriin-zurag", ARK)).toBe("/aimag/arkhangai");
    expect(switchScopePath("/", ARK)).toBe("/aimag/arkhangai");
    expect(switchScopePath("/aimag/arkhangai", ARK)).toBe("/aimag/arkhangai");
  });
});

describe("query scopes", () => {
  it("never writes Ulaanbaatar as 'no filter'", () => {
    expect(inScope("all")).toEqual({});
    expect(inScope("capital")).toEqual({ districtCode: { in: [...DISTRICT_CODES] } });
    expect(inScope("unit:ARK")).toEqual({ districtCode: "ARK" });
    const capital = inScope("capital").districtCode as { in: string[] };
    expect(capital.in.some((code) => AIMAGS.some((a) => a.code === code))).toBe(false);
  });

  it("gives a page with no unit the capital's scope, never the whole country's", () => {
    expect(scopeOf(undefined)).toBe("capital");
    expect(scopeOf(ARK)).toBe("unit:ARK");
    expect(scopeUnit("unit:ARK")).toBe("ARK");
    expect(scopeUnit("capital")).toBeNull();
    expect(scopeUnit("all")).toBeNull();
  });
});
