/**
 * Which khoroo(s) a project is in, and the khoroo map's geometry.
 *
 * The sheet has no khoroo codes or coordinates yet, so the only place a
 * khoroo appears is the project's name as the budget annex writes it
 * ("… 10 дугаар хороо", "… 20, 33 дугаар хороо"). khoroosFromName reads
 * exactly that and nothing else: a name without the word "хороо" gives no
 * khoroo, and the pages say the numbers were read from names. It is a
 * display aid for the map and the project list's khoroo filter only; no
 * signal or total uses it.
 */
import boundaries from "./geo/bayanzurkh-khoroos.json";

export const KHOROO_COUNT = boundaries.khoroos.length;

/** The only district whose khoroo outlines are in lib/geo so far. */
export const MAPPED_DISTRICT = "BZD";

/** Khoroos far larger than the rest; leaving them out lets the dense centre be drawn large. */
export const OUTER_KHOROOS: ReadonlySet<number> = new Set([11, 20, 33, 35]);

/** The khoroo numbers written before "хороо" in a name, ascending, without duplicates. */
export function khoroosFromName(name: string, khorooCount: number = KHOROO_COUNT): number[] {
  const found = new Set<number>();
  // One or more numbers ("20, 33", "19 болон 21"), an optional ordinal word, then "хороо".
  const pattern = /((?:\d{1,2}\s*(?:,|болон|ба|-)?\s*)+)(?:-?\s*(?:дугаар|дүгээр|р))?\s*хороо/giu;
  for (const match of name.matchAll(pattern)) {
    for (const digits of match[1]!.match(/\d{1,2}/g) ?? []) {
      const n = Number(digits);
      if (n >= 1 && n <= khorooCount) found.add(n);
    }
  }
  return [...found].sort((a, b) => a - b);
}

export type KhorooShape = {
  number: number;
  /** SVG path data in the map's coordinate space. */
  path: string;
  /** Where to put the label: the centre of the largest polygon's bounding box. */
  labelX: number;
  labelY: number;
  /** The largest polygon's size in map units, to decide whether a label fits. */
  width: number;
  height: number;
};

export type KhorooMap = { width: number; height: number; shapes: KhorooShape[] };

type Point = readonly number[];

/**
 * Projects the outlines to a flat map `width` units wide. Longitude is
 * scaled by cos(latitude) so shapes keep their proportions; at the size of
 * one district that is all the projection needed. `only` limits the map to
 * some khoroos (the enlarged centre).
 */
export function khorooMap(width: number, only?: ReadonlySet<number>): KhorooMap {
  const khoroos = boundaries.khoroos.filter((k) => !only || only.has(k.number));
  const points = khoroos.flatMap((k) => k.polygons.flat(2) as unknown as Point[]);
  const lons = points.map((p) => p[0]!);
  const lats = points.map((p) => p[1]!);
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = width / ((east - west) * squeeze);
  const x = (lon: number) => (lon - west) * squeeze * scale;
  const y = (lat: number) => (north - lat) * scale;
  const round = (n: number) => Math.round(n * 10) / 10;

  const shapes = khoroos.map((k): KhorooShape => {
    let path = "";
    let best = { area: -1, minX: 0, maxX: 0, minY: 0, maxY: 0 };
    for (const polygon of k.polygons) {
      const outer = (polygon[0] ?? []) as unknown as Point[];
      const xs = outer.map((p) => x(p[0]!));
      const ys = outer.map((p) => y(p[1]!));
      const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
      const area = (box.maxX - box.minX) * (box.maxY - box.minY);
      if (area > best.area) best = { area, ...box };
      for (const ring of polygon as unknown as Point[][]) {
        path += `${ring.map((p, i) => `${i === 0 ? "M" : "L"}${round(x(p[0]!))} ${round(y(p[1]!))}`).join("")}Z`;
      }
    }
    return {
      number: k.number,
      path,
      labelX: round((best.minX + best.maxX) / 2),
      labelY: round((best.minY + best.maxY) / 2),
      width: round(best.maxX - best.minX),
      height: round(best.maxY - best.minY),
    };
  });
  return { width, height: Math.ceil((north - south) * scale), shapes };
}
