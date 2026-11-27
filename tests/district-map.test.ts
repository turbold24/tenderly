import { describe, expect, it } from "vitest";
import { districtMap } from "@/lib/district-map";
import { DISTRICT_CODES } from "@/lib/districts";

describe("districtMap", () => {
  const map = districtMap(720);

  it("has one shape per district, in the districts' order", () => {
    expect(map.shapes.map((s) => s.code)).toEqual(DISTRICT_CODES);
  });

  it("keeps every shape and label inside the map", () => {
    expect(map.width).toBe(720);
    expect(map.height).toBeGreaterThan(300);
    for (const s of map.shapes) {
      expect(s.path.startsWith("M") && s.path.endsWith("Z")).toBe(true);
      expect(s.labelX).toBeGreaterThanOrEqual(0);
      expect(s.labelX).toBeLessThanOrEqual(map.width);
      expect(s.labelY).toBeGreaterThanOrEqual(0);
      expect(s.labelY).toBeLessThanOrEqual(map.height);
    }
  });

  it("puts the districts where they are: Songinokhairkhan west, Baganuur east, Bagakhangai south", () => {
    const at = (code: string) => map.shapes.find((s) => s.code === code)!;
    expect(at("SHD").labelX).toBeLessThan(at("BZD").labelX);
    expect(at("BND").labelX).toBeGreaterThan(at("ND").labelX);
    expect(at("BHD").labelY).toBeGreaterThan(at("HUD").labelY);
  });
});
