/**
 * Articles for the "Нийтлэл" section, read from Sanity (the Studio is in
 * studio/). Read-only and public: the dataset is public, so no token. Only
 * published articles whose date has come are returned.
 *
 * Created on first use, like the database client, so `next build` needs no
 * Sanity settings. With SANITY_PROJECT_ID unset the section is simply empty.
 */
import type { PortableTextBlock } from "@portabletext/react";
import { type SanityClient, createClient } from "@sanity/client";
import { cache } from "react";

export type ArticleSummary = {
  slug: string;
  title: string;
  excerpt: string;
  /** ISO date-time. */
  publishedAt: string;
  /** One of the codes in lib/districts.ts, or null for a city-wide article. */
  districtCode: string | null;
  /** A sample written by AI: labelled on the page and kept out of search engines. */
  isFixture: boolean;
  author: { name: string; role: string | null } | null;
};

export type Article = ArticleSummary & {
  /** YYYY-MM-DD: the data date the article's numbers were taken at. */
  dataAsOf: string | null;
  body: PortableTextBlock[];
};

const SUMMARY = `
  "slug": slug.current,
  title,
  "excerpt": coalesce(excerpt, ""),
  publishedAt,
  "districtCode": coalesce(districtCode, null),
  "isFixture": coalesce(isFixture, false),
  "author": author->{ name, "role": coalesce(role, null) }
`;

const PUBLISHED = `_type == "article" && defined(slug.current) && defined(title) && publishedAt <= now()`;

const LIST_QUERY = `*[${PUBLISHED}] | order(publishedAt desc)[0...$limit]{${SUMMARY}}`;
const ONE_QUERY = `*[${PUBLISHED} && slug.current == $slug][0]{${SUMMARY}, "dataAsOf": coalesce(dataAsOf, null), "body": coalesce(body, [])}`;

let client: SanityClient | null | undefined;

function getClient(): SanityClient | null {
  if (client !== undefined) return client;
  const projectId = process.env.SANITY_PROJECT_ID;
  client = projectId
    ? createClient({
        projectId,
        dataset: process.env.SANITY_DATASET || "production",
        apiVersion: "2026-11-01",
        useCdn: true,
        perspective: "published",
      })
    : null;
  return client;
}

/**
 * Read on every request, like the rest of the site (see `dynamic` in
 * app/layout.tsx): without this Next keeps Sanity's answer in its data cache
 * and a newly published article would not appear. Sanity's CDN still serves
 * the query. Revisit together with static generation.
 */
const FRESH = { cache: "no-store" } as const;

/** Newest first. Throws when Sanity cannot be reached. */
export const getArticles = cache(async (limit = 100): Promise<ArticleSummary[]> => {
  return (await getClient()?.fetch<ArticleSummary[]>(LIST_QUERY, { limit }, FRESH)) ?? [];
});

/**
 * For pages that are not about articles (the home page): an unreachable
 * Sanity leaves the section out instead of failing the page.
 */
export async function getLatestArticles(limit: number): Promise<ArticleSummary[]> {
  try {
    return await getArticles(limit);
  } catch (error) {
    console.error("Could not load articles from Sanity:", error);
    return [];
  }
}

export const getArticle = cache(async (slug: string): Promise<Article | null> => {
  return (await getClient()?.fetch<Article | null>(ONE_QUERY, { slug }, FRESH)) ?? null;
});
