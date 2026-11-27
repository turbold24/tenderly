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

`bayanzurkh-khoroos.json` holds the outlines of Bayanzurkh district's 43
khoroos, as `{ number, polygons }` with `[longitude, latitude]` points
rounded to 5 decimals.

- Source: `khoroos.json` from https://github.com/Tuvshin-Level/khoroo-map
  (commit `821ba8379d`, 2026-05-06), filtered to district "Баянзүрх".
- Licence: 0BSD.
- **Unofficial.** The source does not say where its boundaries come from.
  They are good enough to show roughly where a khoroo is; they are not a
  legal description of any boundary, and the map page says so.

The two sets come from different sources, so Bayanzurkh's outline on the
district map and the outer edge of its khoroos do not match exactly.
