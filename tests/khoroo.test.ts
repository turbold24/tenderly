import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/lib/districts";
import { KHOROO_COUNT, hasKhorooMap, khorooMap, khoroosFromName, outerKhoroos } from "@/lib/khoroo";

describe("khoroo numbers in a project name", () => {
  it("reads the number written before хороо, in every ordinal spelling the annex uses", () => {
    expect(khoroosFromName("Баянзүрх дүүрэг, 10 дугаар хороо, 0.504 км авто замын ажил")).toEqual([10]);
    expect(khoroosFromName("Тохижилтын ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 11 дүгээр хороо)")).toEqual([11]);
    expect(khoroosFromName("Ус зайлуулах шугам (Баянзүрх дүүрэг 34 дүгээр хороо)")).toEqual([34]);
    expect(khoroosFromName("Гэрэлтүүлэг, 5-р хороо")).toEqual([5]);
    expect(khoroosFromName("Гэрэлтүүлэг, 7 хороо")).toEqual([7]);
  });

  it("reads every khoroo of a project that names several", () => {
    expect(khoroosFromName("3 км авто замын ажил (Баянзүрх дүүрэг, 20, 33 дугаар хороо)")).toEqual([20, 33]);
    expect(khoroosFromName("0.5 км авто замын ажил (19, 21 дүгээр хороо, цагаан даваа)")).toEqual([19, 21]);
    expect(khoroosFromName("Засвар (8 болон 3 дугаар хороо)")).toEqual([3, 8]);
  });

  it("gives nothing when the name does not say хороо, whatever other numbers it has", () => {
    expect(khoroosFromName("Баянзүрх дүүргийн эрүүл мэндийн 10 дугаар төвийн гадна фасад")).toEqual([]);
    expect(khoroosFromName("Цагдаагийн газар, 1, 2, 3 дугаар хэлтсийн засвар")).toEqual([]);
    expect(khoroosFromName("0.668 км авто замын ажил")).toEqual([]);
  });

  it("does not take a length or a number outside the district's khoroos", () => {
    expect(khoroosFromName("0.668 км авто замын ажил (37 дугаар хороо)")).toEqual([37]);
    expect(khoroosFromName("Ажил (99 дүгээр хороо)")).toEqual([]);
    expect(khoroosFromName("Ажил (0 дугаар хороо)")).toEqual([]);
  });
});

describe("khoroo map geometry", () => {
  const map = khorooMap("BZD", 1000);

  it("has one closed shape per khoroo, numbered 1 to 43, inside the map", () => {
    expect(KHOROO_COUNT).toBe(43);
    expect(map.shapes.map((s) => s.number)).toEqual(Array.from({ length: 43 }, (_, i) => i + 1));
    for (const s of map.shapes) {
      expect(s.path.startsWith("M"), `khoroo ${s.number}`).toBe(true);
      expect(s.path.endsWith("Z"), `khoroo ${s.number}`).toBe(true);
      expect(s.labelX).toBeGreaterThanOrEqual(0);
      expect(s.labelX).toBeLessThanOrEqual(map.width);
      expect(s.labelY).toBeGreaterThanOrEqual(0);
      expect(s.labelY).toBeLessThanOrEqual(map.height);
    }
  });

  it("keeps the district's proportions: taller than wide at this latitude", () => {
    expect(map.width).toBe(1000);
    expect(map.height).toBeGreaterThan(1000);
    expect(map.height).toBeLessThan(2000);
  });

  it("can draw a subset, scaled to the same width", () => {
    const part = khorooMap("BZD", 1000, new Set([1, 2, 3]));
    expect(part.shapes.map((s) => s.number)).toEqual([1, 2, 3]);
    expect(Math.max(...part.shapes.map((s) => s.width))).toBeGreaterThan(Math.max(...map.shapes.filter((s) => s.number <= 3).map((s) => s.width)));
  });
});

describe("khoroo outlines by district", () => {
  const mapped = DISTRICTS.filter((d) => hasKhorooMap(d.code));

  it("has every district, and nothing else", () => {
    expect(mapped.map((d) => d.code)).toEqual(DISTRICTS.map((d) => d.code));
    expect(hasKhorooMap("XX")).toBe(false);
    expect(() => khorooMap("XX", 1000)).toThrow();
    expect(outerKhoroos("XX").size).toBe(0);
  });

  it("has one shape per khoroo of the district, numbered from 1", () => {
    for (const d of mapped) {
      expect(khorooMap(d.code, 1000).shapes.map((s) => s.number), d.code).toEqual(Array.from({ length: d.khorooCount }, (_, i) => i + 1));
    }
  });

  it("names outer khoroos that exist, and leaves a centre", () => {
    for (const d of mapped) {
      const outer = outerKhoroos(d.code);
      for (const n of outer) expect(n >= 1 && n <= d.khorooCount, `${d.code} ${n}`).toBe(true);
      expect(outer.size, d.code).toBeLessThan(d.khorooCount);
    }
  });

  it("draws the centre larger once the outer khoroos are left out", () => {
    for (const d of mapped) {
      const outer = outerKhoroos(d.code);
      if (outer.size === 0) continue;
      const centre = new Set(Array.from({ length: d.khorooCount }, (_, i) => i + 1).filter((n) => !outer.has(n)));
      const widest = (m: ReturnType<typeof khorooMap>) => Math.max(...m.shapes.filter((s) => centre.has(s.number)).map((s) => s.width));
      expect(widest(khorooMap(d.code, 1000, centre)), d.code).toBeGreaterThan(widest(khorooMap(d.code, 1000)) * 1.5);
    }
  });
});

describe("the link to one khoroo", () => {
  it("opens the district's khoroo map on that khoroo, and says when it came from a location", async () => {
    const { khorooPath } = await import("@/lib/khoroo");
    expect(khorooPath("bzd", 12)).toBe("/duureg/bzd/gazriin-zurag?khoroo=12#picker");
    expect(khorooPath("sbd", 6, true)).toBe("/duureg/sbd/gazriin-zurag?khoroo=6&bairshil=1#picker");
  });

  it("reads a khoroo the district has from the query, and nothing else", async () => {
    const { khorooFromParam } = await import("@/lib/khoroo");
    expect(khorooFromParam("12", 43)).toBe(12);
    expect(khorooFromParam("43", 43)).toBe(43);
    expect(khorooFromParam("44", 43)).toBeNull();
    expect(khorooFromParam("0", 43)).toBeNull();
    expect(khorooFromParam("1e1", 43)).toBeNull();
    expect(khorooFromParam(["3", "4"], 43)).toBeNull();
    expect(khorooFromParam(undefined, 43)).toBeNull();
  });
});
