/**
 * Pure helpers for lists of articles: the reading time, the district filter
 * of /posts and the "Мөн унших" list. No Sanity or Node-only imports, so the
 * tests and client components can load it.
 */

/** The query parameter of /posts that keeps one district's articles: `?duureg=bzd`. */
export const DISTRICT_PARAM = "duureg";

/** Words read per minute; on the slow side, since the articles carry numbers. */
const WORDS_PER_MINUTE = 180;

/** Whole minutes to read `words` words, never less than one. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

type Tagged = { slug: string; districtCode: string | null };

/** The articles about one district; city-wide articles are not in it. */
export function articlesOfDistrict<T extends Tagged>(articles: readonly T[], districtCode: string): T[] {
  return articles.filter((a) => a.districtCode === districtCode);
}

/** The codes of the districts that have an article, each once, in the order given by `order`. */
export function districtsWithArticles(articles: readonly Tagged[], order: readonly string[]): string[] {
  const codes = new Set(articles.map((a) => a.districtCode));
  return order.filter((code) => codes.has(code));
}

/**
 * Up to `limit` other articles to read after `current`: those of the same
 * scope (the same district, or city-wide like it) first, then the rest. The
 * given order (newest first) is kept inside each part.
 */
export function relatedArticles<T extends Tagged>(articles: readonly T[], current: Tagged, limit = 3): T[] {
  const others = articles.filter((a) => a.slug !== current.slug);
  const same = others.filter((a) => a.districtCode === current.districtCode);
  const rest = others.filter((a) => a.districtCode !== current.districtCode);
  return [...same, ...rest].slice(0, limit);
}
