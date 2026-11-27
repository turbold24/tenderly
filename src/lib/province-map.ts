/**
 * The outlines of Mongolia's 21 aimags and the capital as SVG paths, already
 * projected to a flat map (lib/geo/README.md has the source). `label` is
 * where the name goes; with `leader` the name sits beside a shape too small
 * to hold it and a line joins it to `centre`, a point inside the shape.
 */
import data from "./geo/mongolia-provinces.json";

export type ProvinceShape = { slug: string; path: string; centre: [number, number]; label: [number, number]; leader?: boolean };
export type ProvinceMap = { viewBox: [number, number, number, number]; provinces: ProvinceShape[] };

export const PROVINCE_MAP = data as ProvinceMap;
