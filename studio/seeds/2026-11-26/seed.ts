import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { getCliClient } from "sanity/cli";

type SeedArticle = {
  slug: string;
  title: string;
  excerpt: string;
  cover: string;
  alt: string;
  body: string[];
};

const dataAsOf = "2026-11-26";
const key = () => randomUUID().slice(0, 12);

function portableText(line: string) {
  const style = line.startsWith("## ") ? "h2" : "normal";
  const bullet = line.startsWith("- ");
  const text = line.slice(style === "h2" ? 3 : bullet ? 2 : 0);
  const markDefs: { _key: string; _type: "link"; href: string }[] = [];
  const children: { _key: string; _type: "span"; text: string; marks: string[] }[] = [];
  const addSpan = (value: string, marks: string[] = []) => {
    if (value) children.push({ _key: key(), _type: "span", text: value, marks });
  };

  let offset = 0;
  for (const link of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const [, label = "", href = ""] = link;
    if (!/^(\/(?!\/)|https:\/\/)/.test(href)) throw new Error(`Invalid link ${href}`);
    addSpan(text.slice(offset, link.index));
    const linkKey = key();
    markDefs.push({ _key: linkKey, _type: "link", href });
    addSpan(label, [linkKey]);
    offset = link.index + link[0].length;
  }
  addSpan(text.slice(offset));

  return {
    _key: key(),
    _type: "block",
    style,
    ...(bullet ? { listItem: "bullet", level: 1 } : {}),
    markDefs,
    children,
  };
}

async function seed() {
  const articles: SeedArticle[] = JSON.parse(await readFile(new URL("./articles.json", import.meta.url), "utf8"));
  const slugs = articles.map((article) => article.slug);

  if (articles.length !== 20 || new Set(slugs).size !== 20 || new Set(articles.map((article) => article.cover)).size !== 20) {
    throw new Error("Expected 20 articles with distinct slugs and covers.");
  }

  const entries = await Promise.all(articles.map(async (article) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) || article.slug.length > 80 ||
        !/^[a-z]+(?:-[a-z]+)*$/.test(article.cover) || !article.alt.trim() || !article.title.trim() ||
        article.title.length > 120 || !article.excerpt.trim() || article.excerpt.length > 240) {
      throw new Error(`Invalid fields for ${article.slug}`);
    }
    const body = article.body.map(portableText);
    if (body.length < 3 || body.some((block) => !block.children.length) || !body.some((block) => block.markDefs.length)) {
      throw new Error(`Missing article content or source links for ${article.slug}`);
    }
    const filename = `${article.cover}.webp`;
    const image = await readFile(new URL(`./covers/${filename}`, import.meta.url));
    return { article, body, filename, image };
  }));

  if (!process.argv.includes("--write")) {
    console.log(`Checked ${entries.length} articles and covers. Pass --write to seed Sanity.`);
    return;
  }

  const client = getCliClient({ apiVersion: "2026-11-01" }).withConfig({ useCdn: false, perspective: "raw" });
  const { projectId, dataset, token } = client.config();
  if (projectId !== "d4v3088e" || dataset !== "production" || !token) {
    throw new Error("Use the authenticated Tenderly Studio CLI for the production dataset.");
  }

  const existing = await client.fetch<string[]>(
    '*[_type == "article" && slug.current in $slugs].slug.current',
    { slugs },
  );
  const pending = entries.filter(({ article }) => !existing.includes(article.slug));
  const transaction = client.transaction();
  const publishedAt = Date.now();

  // Sanity deduplicates image assets by content, including uploads from a retry.
  for (const [index, { article, body, filename, image }] of pending.entries()) {
    const asset = await client.assets.upload("image", image, { filename, contentType: "image/webp" });
    transaction.create({
      _type: "article",
      title: article.title,
      slug: { _type: "slug", current: article.slug },
      excerpt: article.excerpt,
      coverImage: { _type: "image", asset: { _type: "reference", _ref: asset._id }, alt: article.alt },
      publishedAt: new Date(publishedAt - index * 1000).toISOString(),
      districtCode: "BZD",
      dataAsOf,
      isFixture: true,
      body,
    });
    console.log(`Uploaded cover ${index + 1}/${pending.length} for ${article.slug}`);
  }

  if (pending.length > 0) await transaction.commit({ visibility: "sync" });
  console.log(`Created ${pending.length} published articles. Found ${entries.length - pending.length} existing slugs.`);
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
