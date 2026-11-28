/**
 * Which khoroo a point is in, by the outlines in lib/geo: the home page's
 * "near me" entry point asks this for the reader's location. The outlines are
 * unofficial (lib/geo/README.md), so the answer is approximate near a
 * boundary, and the pages that show it say so.
 *
 * The home page loads this module only when the reader asks to be located, and
 * runs it in the browser: the coordinates are never sent to the server.
 */
import { khorooOutlines } from "./khoroo";

export type KhorooLocation = { districtCode: string; number: number };

type Ring = number[][];

/** Even-odd ray casting: true when the point is inside the closed ring. A point exactly on an edge may fall either way. */
function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as [number, number];
    const [xj, yj] = ring[j] as [number, number];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Inside the polygon's outer ring and in none of its holes. */
export function inPolygon(lon: number, lat: number, polygon: Ring[]): boolean {
  const [outer, ...holes] = polygon;
  return outer !== undefined && inRing(lon, lat, outer) && !holes.some((hole) => inRing(lon, lat, hole));
}

/** The khoroo whose outline holds the point, or null when it is outside every outline (outside Ulaanbaatar). */
export function locateKhoroo(lon: number, lat: number): KhorooLocation | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  for (const { districtCode, khoroos } of khorooOutlines()) {
    for (const khoroo of khoroos) {
      if (khoroo.polygons.some((polygon) => inPolygon(lon, lat, polygon))) return { districtCode, number: khoroo.number };
    }
  }
  return null;
}
