import { ArrowLeft, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/article-body";
import { ArticleImage } from "@/components/article-image";
import { ArticleCard, ArticleMeta, FIXTURE_LABEL } from "@/components/article-card";
import { Link } from "@/components/link";
import { relatedArticles } from "@/lib/article-list";
import { articleImageUrl, getArticle, getLatestArticles } from "@/lib/articles";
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

  return (
    <article className="grid gap-6">
      <p className="m-0">
        <Link href="/posts" block>
          <ArrowLeft aria-hidden="true" size={16} className="mr-1" />
          Бүх нийтлэл
        </Link>
      </p>

      <header className="grid max-w-[70ch] gap-3">
        <ArticleMeta article={article} />
        <h1 className="m-0 text-h1 sm:text-[32px] sm:leading-10">{article.title}</h1>
        <p className="m-0 text-fg-muted sm:text-[18px] sm:leading-7">{article.excerpt}</p>
      </header>

      {article.cover ? (
        <ArticleImage
          image={article.cover}
          aspect={16 / 9}
          sizes="(min-width: 768px) 70ch, 100vw"
          eager
          className="max-w-[70ch] rounded-xl border border-line"
        />
      ) : null}

      {article.isFixture ? (
        <aside
          aria-label={FIXTURE_LABEL}
          className="flex max-w-[70ch] gap-3 rounded-xl border border-line-strong bg-surface-muted p-4 text-small"
        >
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

      <footer className="grid max-w-[70ch] gap-1 border-t border-line pt-4 text-small text-fg-muted">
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
        <section aria-labelledby="related" className="grid gap-4 border-t border-line pt-6">
          <h2 id="related" className="m-0 text-h2">
            Мөн унших
          </h2>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((other, index) => (
              <ArticleCard key={other.slug} article={other} index={index} headingLevel="h3" />
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
