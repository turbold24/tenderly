# Boundaries

## Districts

`ulaanbaatar-districts.json` holds the outlines of Ulaanbaatar's nine
districts, as `{ code, polygons }` with `[longitude, latitude]` points
rounded to 4 decimals (about 10 m). The home page's district map draws it.

- Source: geoBoundaries, Mongolia ADM2 (`MNG-ADM2-93677404`, boundaries of
  2021, build of 2026-11-02), https://www.geoboundaries.org. Its source is
  the National Statistics Office of Mongolia and OCHA ROAP:
  https://data.humdata.org/dataset/mongolia-administrative-boundaries-polygon-polyline
- Licence: CC BY 3.0 IGO. **Attribution is required**; the map's caption
  carries it.
- Taken as is: the nine features named after the districts, kept only where
  they lie around the capital (other aimags have soums called Баянгол and
  Сүхбаатар). Nothing was simplified or moved.
- A statistical boundary set, not a legal description of any boundary; the
  caption says so.

## Khoroos

`bayanzurkh-khoroos.json` and `sukhbaatar-khoroos.json` hold the outlines
of Bayanzurkh district's 43 khoroos and Sukhbaatar district's 20, as
`{ number, polygons }` with `[longitude, latitude]` points rounded to 5
decimals. `lib/khoroo.ts` lists the districts that have a file.

- Source: `khoroos.json` from https://github.com/Tuvshin-Level/khoroo-map
  (commit `821ba8379d`, 2026-05-06), filtered to district "Баянзүрх" and
  "Сүхбаатар". The file has all nine districts; another is added by the
  same recipe: keep that district's entries, sorted by `khoroo_number`,
  take each `geometry.coordinates` as `polygons`, round to 5 decimals.
- Licence: 0BSD.
- **Unofficial.** The source does not say where its boundaries come from.
  They are good enough to show roughly where a khoroo is; they are not a
  legal description of any boundary, and the map page says so.

The two sets come from different sources, so a district's outline on the
district map and the outer edge of its khoroos do not match exactly.

## Provinces

`mongolia-provinces.json` holds the outlines of the 21 aimags and the
capital, as `{ slug, path, centre, label }`: SVG path data already projected
to a flat map (`viewBox` is its frame), a point inside the shape and where
the name goes. The home page's national map draws it.

- Source: Natural Earth 1:10m Admin 1 (states and provinces),
  https://www.naturalearthdata.com. Public domain; the map's caption names
  it anyway.
- Taken from the Lovable prototype (`src/lib/provinces.ts`), which had
  projected and simplified it for a 1200-unit-wide drawing. The slugs match
  `lib/provinces.ts`.
- **A general outline**, simplified: Ulaanbaatar is about 15 points. Good
  for choosing an aimag on a national map; not for anything that needs the
  boundary itself. It does not match the district outlines above, which come
  from a different, more detailed source.
