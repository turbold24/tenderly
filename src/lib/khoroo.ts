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
import bagakhangai from "./geo/bagakhangai-khoroos.json";
import baganuur from "./geo/baganuur-khoroos.json";
import bayangol from "./geo/bayangol-khoroos.json";
import bayanzurkh from "./geo/bayanzurkh-khoroos.json";
import chingeltei from "./geo/chingeltei-khoroos.json";
import khanUul from "./geo/khan-uul-khoroos.json";
import nalaikh from "./geo/nalaikh-khoroos.json";
import songinokhairkhan from "./geo/songinokhairkhan-khoroos.json";
import sukhbaatar from "./geo/sukhbaatar-khoroos.json";

type Boundaries = { khoroos: { number: number; polygons: number[][][][] }[] };

/**
 * The khoroo outlines in lib/geo, by district code: all nine districts.
 * `outer` are the khoroos far larger than the rest: leaving them out lets the
 * dense centre be drawn large. Chosen by eye from a drawing of each district;
 * Baganuur and Bagakhangai have few khoroos of like size, and none is left out.
 */
const OUTLINES: Record<string, { boundaries: Boundaries; outer: ReadonlySet<number> }> = {
  BZD: { boundaries: bayanzurkh, outer: new Set([11, 20, 33, 35]) },
  SBD: { boundaries: sukhbaatar, outer: new Set([15, 16, 17, 18, 19, 20]) },
  CHD: { boundaries: chingeltei, outer: new Set([16, 17, 18, 19, 20, 21, 22, 23, 24]) },
  BGD: { boundaries: bayangol, outer: new Set([20, 29]) },
  HUD: { boundaries: khanUul, outer: new Set([8, 10, 11, 12, 13, 14, 21, 22, 23, 24]) },
  SHD: { boundaries: songinokhairkhan, outer: new Set([1, 20, 21, 22, 24, 25, 32, 33, 34, 42]) },
  ND: { boundaries: nalaikh, outer: new Set([1, 3, 4, 5, 6]) },
  BND: { boundaries: baganuur, outer: new Set() },
  BHD: { boundaries: bagakhangai, outer: new Set() },
};

/** Every district's khoroo outlines as [longitude, latitude] rings, for lib/khoroo-locate.ts. */
export const khorooOutlines = (): { districtCode: string; khoroos: Boundaries["khoroos"] }[] =>
  Object.entries(OUTLINES).map(([districtCode, o]) => ({ districtCode, khoroos: o.boundaries.khoroos }));

/** The khoroo map page's query parameters: the khoroo to open with, and that it came from the reader's location. */
export const KHOROO_PARAM = "khoroo";
export const LOCATED_PARAM = "bairshil";

/** The khoroo map page of a district (by slug) opened on one khoroo. `located`: found from the reader's location. */
export function khorooPath(districtSlug: string, number: number, located = false): string {
  return `/duureg/${districtSlug}/gazriin-zurag?${KHOROO_PARAM}=${number}${located ? `&${LOCATED_PARAM}=1` : ""}#picker`;
}

/** The khoroo a query value names, when the district has it: "12" → 12; anything else is null. */
export function khorooFromParam(value: string | string[] | undefined, khorooCount: number): number | null {
  if (typeof value !== "string" || !/^\d{1,2}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= khorooCount ? n : null;
}

/** Bayanzurkh's: what khoroosFromName assumes when it is not told the district's own count. */
export const KHOROO_COUNT = bayanzurkh.khoroos.length;

/** True when the district's khoroo outlines are in lib/geo. */
export const hasKhorooMap = (districtCode: string): boolean => districtCode in OUTLINES;

/** The district's khoroos left out of the enlarged centre; empty for a district without outlines. */
export const outerKhoroos = (districtCode: string): ReadonlySet<number> => OUTLINES[districtCode]?.outer ?? new Set();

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
 * some khoroos (the enlarged centre). Throws for a district without outlines:
 * ask hasKhorooMap first.
 */
export function khorooMap(districtCode: string, width: number, only?: ReadonlySet<number>): KhorooMap {
  const outlines = OUTLINES[districtCode];
  if (!outlines) throw new Error(`No khoroo outlines for district ${districtCode}`);
  const khoroos = outlines.boundaries.khoroos.filter((k) => !only || only.has(k.number));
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
