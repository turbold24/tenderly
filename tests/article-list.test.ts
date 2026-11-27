import { describe, expect, it } from "vitest";
import { articlesOfDistrict, districtsWithArticles, pageNumbers, pageOf, readingMinutes, relatedArticles } from "@/lib/article-list";

const articles = [
  { slug: "a", districtCode: null },
  { slug: "b", districtCode: "BZD" },
  { slug: "c", districtCode: "SBD" },
  { slug: "d", districtCode: "BZD" },
  { slug: "e", districtCode: null },
];
const slugs = (list: { slug: string }[]) => list.map((a) => a.slug);

describe("readingMinutes", () => {
  it("rounds to whole minutes and never goes below one", () => {
    expect(readingMinutes(0)).toBe(1);
    expect(readingMinutes(60)).toBe(1);
    expect(readingMinutes(540)).toBe(3);
    expect(readingMinutes(700)).toBe(4);
  });
});

describe("articlesOfDistrict", () => {
  it("keeps one district's articles and leaves city-wide ones out", () => {
    expect(slugs(articlesOfDistrict(articles, "BZD"))).toEqual(["b", "d"]);
    expect(articlesOfDistrict(articles, "CHD")).toEqual([]);
  });
});

describe("districtsWithArticles", () => {
  it("lists each district once, in the registry's order", () => {
    expect(districtsWithArticles(articles, ["BZD", "SBD", "CHD"])).toEqual(["BZD", "SBD"]);
    expect(districtsWithArticles(articles, ["SBD", "BZD"])).toEqual(["SBD", "BZD"]);
  });
});

describe("relatedArticles", () => {
  it("puts the same district first and leaves the article itself out", () => {
    expect(slugs(relatedArticles(articles, { slug: "b", districtCode: "BZD" }))).toEqual(["d", "a", "c"]);
  });

  it("treats city-wide as a scope of its own", () => {
    expect(slugs(relatedArticles(articles, { slug: "a", districtCode: null }))).toEqual(["e", "b", "c"]);
  });

  it("returns at most the limit, and nothing when there is no other article", () => {
    expect(relatedArticles(articles, { slug: "a", districtCode: null }, 1)).toHaveLength(1);
    expect(relatedArticles([articles[0]!], articles[0]!)).toEqual([]);
  });
});

describe("pageOf", () => {
  const twenty = Array.from({ length: 20 }, (_, i) => i);

  it("cuts the list into pages of nine", () => {
    expect(pageOf(twenty, undefined)).toEqual({ items: twenty.slice(0, 9), page: 1, pageCount: 3, offset: 0 });
    expect(pageOf(twenty, "2")).toEqual({ items: twenty.slice(9, 18), page: 2, pageCount: 3, offset: 9 });
    expect(pageOf(twenty, "3").items).toEqual([18, 19]);
    expect(pageOf(twenty.slice(0, 9), "1").pageCount).toBe(1);
  });

  it("gives the first page for anything that is not a page number", () => {
    for (const wanted of ["0", "-1", "1.5", "abc", "", ["2"], undefined]) expect(pageOf(twenty, wanted).page).toBe(1);
  });

  it("gives the last page for a number past the end, and one empty page for no items", () => {
    expect(pageOf(twenty, "99").page).toBe(3);
    expect(pageOf([], "4")).toEqual({ items: [], page: 1, pageCount: 1, offset: 0 });
  });
});

describe("pageNumbers", () => {
  it("lists every page while they are few", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the ends and the current page's neighbours, with gaps between", () => {
    expect(pageNumbers(1, 12)).toEqual([1, 2, null, 12]);
    expect(pageNumbers(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(pageNumbers(12, 12)).toEqual([1, null, 11, 12]);
  });

  it("fills a gap of one page", () => {
    expect(pageNumbers(3, 12)).toEqual([1, 2, 3, 4, null, 12]);
    expect(pageNumbers(4, 6)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
