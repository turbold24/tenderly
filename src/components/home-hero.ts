/**
 * What the home page's hero is given, and the pieces both heroes share. There are two heroes with the
 * same props, so the page swaps one for the other by its name alone: HomeHeroPhoto (home-hero-photo.tsx),
 * the one in use, and HomeHeroClassic (home-hero-classic.tsx), the first design, kept.
 */

export type HomeHeroProps = {
  /** Aimags on the map, without the capital. */
  aimagCount: number;
  /** The districts that have projects, by name ("Баянзүрх"). */
  districtNames: string[];
  /** How many aimags have projects. */
  aimagsWithData: number;
  projectCount: number;
  supplierCount: number;
  /** Projects with a step that is not found, out of `listedCount`. */
  incompleteCount: number;
  listedCount: number;
  /** One budget level's total with its label; levels are never added together. Null: no total cost is recorded. */
  total: { label: string; amountMnt: bigint } | null;
};

/**
 * A band as wide as the window inside the page's column: the content keeps the column, the background and
 * borders (set with `before:`) run edge to edge. The body clips the overflow (globals.css).
 */
export const HOME_BLEED = "relative isolate before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:content-['']";

/** The line that closes either hero. */
export const HOME_SOURCES = "Эх сурвалж: Шилэн данс · Цахим худалдан авах ажиллагааны систем (tender.gov.mn) · Төсвийн баримт";
