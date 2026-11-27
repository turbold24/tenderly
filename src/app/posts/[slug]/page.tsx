import { ArrowLeft, Clock, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/article-body";
import { ArticleImage } from "@/components/article-image";
import { FIXTURE_LABEL, articleDate } from "@/components/article-card";
import { readingMinutes, relatedArticles } from "@/lib/article-list";
import { articleImageUrl, getArticle, getLatestArticles } from "@/lib/articles";
import { getDistrict, scopeLabel } from "@/lib/districts";
import { DISCLAIMER } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) return { title: "Нийтлэл олдсонгүй" };
  return {
    title: article.title,
    description: article.excerpt,
    openGraph: article.cover ? { images: [{ url: articleImageUrl(article.cover, 1200, 1200 / 630), width: 1200, height: 630 }] } : undefined,
    // Samples written by AI stay out of search engines.
    robots: article.isFixture ? { index: false, follow: false } : undefined,
  };
}

export default async function ArticlePage({ params }: Props) {
  const article = await getArticle((await params).slug);
  if (!article) notFound();
  // Left out, like the home page's section, when the list cannot be read.
  const related = relatedArticles(await getLatestArticles(100), article);

  const scope = scopeLabel(article.districtCode ? getDistrict(article.districtCode) : undefined);

  return (
    <div className="grid gap-8 sm:gap-10">
      <p className="m-0">
        <NextLink
          href="/posts"
          className="inline-flex min-h-11 items-center gap-2 rounded-[2px] text-small font-normal text-fg-muted no-underline hover:text-link"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Бүх нийтлэл
        </NextLink>
      </p>

      <article className="mx-auto grid w-full max-w-3xl gap-8">
        <header className="grid gap-4">
          <p className="m-0 text-caption font-semibold text-link">
            {scope}
            {article.isFixture ? " · Жишээ нийтлэл" : ""}
          </p>
          <h1 className="m-0 text-[30px] leading-[1.3] font-extrabold break-words sm:text-[36px]">{article.title}</h1>
          <p className="m-0 text-[18px] leading-7 text-fg-muted">{article.excerpt}</p>
          <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pt-2 pb-6 text-caption font-normal text-fg-muted">
            <span className="font-semibold text-fg">{article.author?.name ?? "Tenderly"}</span>
            <time dateTime={article.publishedAt} className="tabular-nums">
              {articleDate(article.publishedAt)}
            </time>
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden="true" size={14} className="flex-none" />
              {readingMinutes(article.words)} минут уншина
            </span>
          </p>
        </header>

        {article.cover ? (
          <ArticleImage image={article.cover} aspect={16 / 9} sizes="(min-width: 768px) 768px, 100vw" eager className="rounded-lg" />
        ) : null}

        {article.isFixture ? (
          <aside aria-label={FIXTURE_LABEL} className="flex gap-3 rounded-lg border border-line-strong bg-surface-muted p-4 text-small">
            <Sparkles aria-hidden="true" size={18} className="mt-px flex-none text-fg-muted" />
            <div className="grid gap-1">
              <p className="m-0 font-semibold">{FIXTURE_LABEL}</p>
              <p className="m-0 text-fg-muted">
                Тоонуудыг сайтын өгөгдлөөс{article.dataAsOf ? ` ${article.dataAsOf}-ний байдлаар` : ""} тооцсон.
                Бичвэрийг хиймэл оюун бичсэн, хүн хянаж баталгаажуулаагүй. Албан ёсны мэдэгдэл биш.
              </p>
            </div>
          </aside>
        ) : null}

        <ArticleBody value={article.body} />

        <footer className="grid gap-1 border-t border-line pt-6 text-small text-fg-muted">
          {article.author ? (
            <p className="m-0">
              Зохиогч: <span className="font-medium text-fg">{article.author.name}</span>
              {article.author.role ? `, ${article.author.role}` : ""}
            </p>
          ) : null}
          {article.dataAsOf ? (
            <p className="m-0">
              Өгөгдлийн огноо: <span className="tabular-nums">{article.dataAsOf}</span>. Түүнээс хойш өгөгдөл шинэчлэгдсэн
              бол сайтын бусад хуудасны тоо энэ нийтлэлийнхээс зөрж болно.
            </p>
          ) : null}
          <p className="m-0">Дохионы тухай: {DISCLAIMER}</p>
        </footer>

        {related.length > 0 ? (
          <section aria-labelledby="related" className="grid gap-2 border-t border-line pt-8">
            <h2 id="related" className="m-0 text-[18px] leading-7 font-bold">
              Мөн унших
            </h2>
            <ul className="m-0 list-none divide-y divide-line p-0">
              {related.map((other) => (
                <li key={other.slug}>
                  <NextLink
                    href={`/posts/${other.slug}`}
                    className="flex min-h-11 items-center rounded-[2px] py-4 font-medium text-fg no-underline hover:text-link"
                  >
                    {other.title}
                  </NextLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </div>
  );
}
