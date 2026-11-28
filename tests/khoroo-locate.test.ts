import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/lib/districts";
import { khorooOutlines } from "@/lib/khoroo";
import { inPolygon, locateKhoroo } from "@/lib/khoroo-locate";

describe("a point in a polygon", () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
  const hole = [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]];

  it("is inside the outer ring and outside it", () => {
    expect(inPolygon(5, 1, [square])).toBe(true);
    expect(inPolygon(11, 5, [square])).toBe(false);
    expect(inPolygon(5, -1, [square])).toBe(false);
  });

  it("is not inside a hole", () => {
    expect(inPolygon(5, 5, [square, hole])).toBe(false);
    expect(inPolygon(3, 5, [square, hole])).toBe(true);
  });

  it("is in no polygon without rings", () => {
    expect(inPolygon(0, 0, [])).toBe(false);
  });
});

describe("the khoroo of a location", () => {
  it("finds the district of well-known places", () => {
    expect(locateKhoroo(106.9177, 47.9186)?.districtCode).toBe("SBD"); // Sukhbaatar Square
    expect(locateKhoroo(106.9165, 47.8853)?.districtCode).toBe("HUD"); // Zaisan
    expect(locateKhoroo(106.8947, 47.9216)?.districtCode).toBe("BGD"); // Gandan
    expect(locateKhoroo(106.953, 47.909)?.districtCode).toBe("BZD"); // Narantuul
    expect(locateKhoroo(107.2536, 47.7722)?.districtCode).toBe("ND"); // Nalaikh
    expect(locateKhoroo(108.365, 47.787)?.districtCode).toBe("BND"); // Baganuur
  });

  it("gives a khoroo number the district has", () => {
    for (const [lon, lat] of [[106.9177, 47.9186], [106.953, 47.909], [107.2536, 47.7722]] as const) {
      const found = locateKhoroo(lon, lat)!;
      const district = DISTRICTS.find((d) => d.code === found.districtCode)!;
      expect(found.number).toBeGreaterThanOrEqual(1);
      expect(found.number).toBeLessThanOrEqual(district.khorooCount);
    }
  });

  it("finds nothing outside Ulaanbaatar, or for a location that is not a number", () => {
    expect(locateKhoroo(105.96, 49.47)).toBeNull(); // Darkhan
    expect(locateKhoroo(116.4, 39.9)).toBeNull(); // Beijing
    expect(locateKhoroo(0, 0)).toBeNull();
    expect(locateKhoroo(Number.NaN, 47.9)).toBeNull();
  });

  it("puts the middle of most khoroos back in that khoroo", () => {
    // The mean of a ring's points is inside the khoroo unless its shape is strongly concave, so most land at home.
    let same = 0;
    let total = 0;
    for (const { districtCode, khoroos } of khorooOutlines()) {
      for (const khoroo of khoroos) {
        const ring = khoroo.polygons[0]![0]!;
        const lon = ring.reduce((sum, p) => sum + p[0]!, 0) / ring.length;
        const lat = ring.reduce((sum, p) => sum + p[1]!, 0) / ring.length;
        const found = locateKhoroo(lon, lat);
        total += 1;
        if (found?.districtCode === districtCode && found.number === khoroo.number) same += 1;
      }
    }
    expect(total).toBe(204);
    expect(same / total).toBeGreaterThan(0.9);
  });
});
