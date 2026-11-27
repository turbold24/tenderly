/**
 * The outlines of Ulaanbaatar's nine districts as SVG paths, from
 * lib/geo/ulaanbaatar-districts.json (see lib/geo/README.md for the source).
 * Every district is drawn where it is: the three outlying ones are not moved
 * into an inset, so the central districts are small on the map.
 */
import boundaries from "./geo/ulaanbaatar-districts.json";

export type DistrictShape = {
  code: string;
  /** SVG path data in the map's coordinate space. */
  path: string;
  /** The centroid of the largest polygon: where the label goes. */
  labelX: number;
  labelY: number;
  /** The largest polygon's bounding box in map units, to decide which label fits. */
  width: number;
  height: number;
};

export type DistrictMap = { width: number; height: number; shapes: DistrictShape[] };

type Ring = number[][];

/** Area-weighted centre of a closed ring, and its absolute area. */
function centroid(ring: Ring): { x: number; y: number; area: number } {
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i] as [number, number];
    const [x1, y1] = ring[(i + 1) % ring.length] as [number, number];
    const cross = x0 * y1 - x1 * y0;
    twiceArea += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (twiceArea === 0) return { x: ring[0]?.[0] ?? 0, y: ring[0]?.[1] ?? 0, area: 0 };
  return { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea), area: Math.abs(twiceArea) / 2 };
}

/**
 * Projects the outlines to a flat map `width` units wide. Longitude is
 * scaled by cos(latitude) so shapes keep their proportions; at the size of
 * one city that is all the projection needed.
 */
export function districtMap(width: number): DistrictMap {
  const all = boundaries.districts.flatMap((d) => d.polygons.flat(2)) as number[][];
  const lons = all.map((p) => p[0]!);
  const lats = all.map((p) => p[1]!);
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = width / ((east - west) * squeeze);
  const round = (n: number) => Math.round(n * 10) / 10;
  const project = (p: number[]) => [(p[0]! - west) * squeeze * scale, (north - p[1]!) * scale];

  const shapes = boundaries.districts.map((d): DistrictShape => {
    let path = "";
    let best = { area: -1, x: 0, y: 0, width: 0, height: 0 };
    for (const polygon of d.polygons as number[][][][]) {
      const rings = polygon.map((ring) => ring.map(project));
      for (const ring of rings) path += `${ring.map((p, i) => `${i === 0 ? "M" : "L"}${round(p[0]!)} ${round(p[1]!)}`).join("")}Z`;
      const outer = rings[0] ?? [];
      const c = centroid(outer);
      if (c.area > best.area) {
        const xs = outer.map((p) => p[0]!);
        const ys = outer.map((p) => p[1]!);
        best = { ...c, width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      }
    }
    return { code: d.code, path, labelX: round(best.x), labelY: round(best.y), width: round(best.width), height: round(best.height) };
  });
  return { width, height: Math.ceil((north - south) * scale), shapes };
}
