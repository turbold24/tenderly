import { describe, expect, it } from "vitest";
import { articlesOfDistrict, districtsWithArticles, readingMinutes, relatedArticles } from "@/lib/article-list";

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
