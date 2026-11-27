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
import { createImageUrlBuilder } from "@sanity/image-url";
import { cache } from "react";

/** An image as stored in Sanity, with the author's crop and focus point and the original's size. */
export type ArticleImage = {
  asset: { _ref: string };
  crop?: { top: number; bottom: number; left: number; right: number };
  hotspot?: { x: number; y: number; height: number; width: number };
  alt: string;
  dimensions: { width: number; height: number } | null;
};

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
  cover: ArticleImage | null;
  /** Words in the body's text, for the reading time (lib/article-list.ts). */
  words: number;
};

export type Article = ArticleSummary & {
  /** YYYY-MM-DD: the data date the article's numbers were taken at. */
  dataAsOf: string | null;
  body: PortableTextBlock[];
};

const IMAGE = `asset, crop, hotspot, "alt": coalesce(alt, ""), "dimensions": asset->metadata.dimensions{ width, height }`;

const SUMMARY = `
  "slug": slug.current,
  title,
  "excerpt": coalesce(excerpt, ""),
  publishedAt,
  "districtCode": coalesce(districtCode, null),
  "isFixture": coalesce(isFixture, false),
  "author": author->{ name, "role": coalesce(role, null) },
  "cover": select(defined(coverImage.asset) => coverImage{ ${IMAGE} }, null),
  "words": count(string::split(pt::text(coalesce(body, [])), " "))
`;

const PUBLISHED = `_type == "article" && defined(slug.current) && defined(title) && publishedAt <= now()`;

const LIST_QUERY = `*[${PUBLISHED}] | order(publishedAt desc)[0...$limit]{${SUMMARY}}`;
const ONE_QUERY = `*[${PUBLISHED} && slug.current == $slug][0]{${SUMMARY}, "dataAsOf": coalesce(dataAsOf, null), "body": coalesce(body[]{ ..., _type == "image" => { ${IMAGE}, "caption": coalesce(caption, null) } }, [])}`;

function dataset(): string {
  return process.env.SANITY_DATASET || "production";
}

/**
 * The address of an image on Sanity's image CDN at the given width, cut to
 * `aspect` (width / height) around the author's focus point when given.
 * `auto=format` serves WebP or AVIF to browsers that take it.
 */
export function articleImageUrl(image: ArticleImage, width: number, aspect?: number): string {
  const builder = createImageUrlBuilder({ projectId: process.env.SANITY_PROJECT_ID ?? "", dataset: dataset() })
    .image(image)
    .width(width)
    .auto("format");
  return (aspect ? builder.height(Math.round(width / aspect)).fit("crop") : builder).url();
}

let client: SanityClient | null | undefined;

function getClient(): SanityClient | null {
  if (client !== undefined) return client;
  const projectId = process.env.SANITY_PROJECT_ID;
  client = projectId
    ? createClient({
        projectId,
        dataset: dataset(),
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
