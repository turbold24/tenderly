import { describe, expect, it } from "vitest";
import { PROVINCE_MAP } from "@/lib/province-map";
import { CAPITAL_SLUG, CITY_PATH, PROVINCES, provinceGenitive, provinceLabel } from "@/lib/provinces";

describe("provinces", () => {
  it("lists the 21 aimags and the capital, each once", () => {
    expect(PROVINCES).toHaveLength(22);
    expect(new Set(PROVINCES.map((p) => p.slug)).size).toBe(22);
    expect(PROVINCES.filter((p) => p.centre === null).map((p) => p.slug)).toEqual([CAPITAL_SLUG]);
  });

  it("names the capital a city and the others aimags", () => {
    const by = (slug: string) => PROVINCES.find((p) => p.slug === slug)!;
    expect(provinceLabel(by(CAPITAL_SLUG))).toBe("Улаанбаатар хот");
    expect(provinceGenitive(by(CAPITAL_SLUG))).toBe("Улаанбаатар хотын");
    expect(provinceLabel(by("khentii"))).toBe("Хэнтий аймаг");
    expect(provinceGenitive(by("khentii"))).toBe("Хэнтий аймгийн");
    expect(CITY_PATH).toBe("/aimag/ulaanbaatar");
  });
});

describe("PROVINCE_MAP", () => {
  const [left, top, width, height] = PROVINCE_MAP.viewBox;
  const at = (slug: string) => PROVINCE_MAP.provinces.find((s) => s.slug === slug)!;

  it("has one outline per province", () => {
    expect(PROVINCE_MAP.provinces.map((s) => s.slug).sort()).toEqual(PROVINCES.map((p) => p.slug).sort());
  });

  it("keeps every outline, centre and label inside the frame", () => {
    for (const s of PROVINCE_MAP.provinces) {
      expect(s.path.startsWith("M") && s.path.includes("Z")).toBe(true);
      const numbers = s.path.replace(/[MLZ]/g, " ").trim().split(/[\s,]+/).map(Number);
      const points = [...numbers, ...s.centre, ...s.label];
      for (let i = 0; i < points.length; i += 2) {
        expect(points[i]).toBeGreaterThanOrEqual(left);
        expect(points[i]).toBeLessThanOrEqual(left + width);
        expect(points[i + 1]).toBeGreaterThanOrEqual(top);
        expect(points[i + 1]).toBeLessThanOrEqual(top + height);
      }
    }
  });

  it("puts the provinces where they are: Bayan-Ölgii west, Dornod east, Khövsgöl north, Ömnögovi south", () => {
    const capital = at(CAPITAL_SLUG).centre;
    expect(at("bayan-olgii").centre[0]).toBeLessThan(capital[0]);
    expect(at("dornod").centre[0]).toBeGreaterThan(capital[0]);
    expect(at("khovsgol").centre[1]).toBeLessThan(capital[1]);
    expect(at("omnogovi").centre[1]).toBeGreaterThan(capital[1]);
  });
});
