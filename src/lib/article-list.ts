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

/** The query parameter of /posts that picks a page of the list: `?khuudas=2`. The first page has none. */
export const PAGE_PARAM = "khuudas";

/** Articles on one page of /posts: three rows of the three-column grid. */
export const ARTICLES_PER_PAGE = 9;

export type Page<T> = {
  items: T[];
  /** From 1. */
  page: number;
  pageCount: number;
  /** The place of the page's first item in the whole list, from 0. */
  offset: number;
};

/**
 * One page of `items`. `wanted` is the query parameter as it came: anything
 * that is not a whole number from 1 gives the first page, and a number past
 * the end gives the last one. An empty list is one empty page.
 */
export function pageOf<T>(items: readonly T[], wanted: unknown, size = ARTICLES_PER_PAGE): Page<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const asked = typeof wanted === "string" && /^[1-9]\d{0,8}$/.test(wanted) ? Number(wanted) : 1;
  const page = Math.min(asked, pageCount);
  const offset = (page - 1) * size;
  return { items: items.slice(offset, offset + size), page, pageCount, offset };
}

/**
 * The page numbers to link to around `page`: the first, the last, and the
 * current one with a neighbour on each side. `null` stands for a gap; a gap
 * of a single page is filled in instead.
 */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  const out: (number | null)[] = [];
  let last = 0;
  for (let n = 1; n <= pageCount; n++) {
    if (n !== 1 && n !== pageCount && Math.abs(n - page) > 1) continue;
    if (n - last === 2) out.push(n - 1);
    else if (n - last > 2) out.push(null);
    out.push(n);
    last = n;
  }
  return out;
}
