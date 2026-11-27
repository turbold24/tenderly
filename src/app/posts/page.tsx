import type { Metadata } from "next";
import NextLink from "next/link";
import { ArticleCard } from "@/components/article-card";
import { CARD } from "@/components/card";
import { Link } from "@/components/link";
import { PageHead } from "@/components/page-head";
import { Pagination } from "@/components/pagination";
import { DISTRICT_PARAM, PAGE_PARAM, articlesOfDistrict, districtsWithArticles, pageOf } from "@/lib/article-list";
import { getArticles } from "@/lib/articles";
import { cx } from "@/lib/cx";
import { DISTRICTS, getDistrict, scopeLabel } from "@/lib/districts";

export const metadata: Metadata = {
  title: "Нийтлэл",
  description: "Улаанбаатарын дүүргүүдийн төсвийн хөрөнгө оруулалтын өгөгдлийн тойм, тайлбар.",
};

const CHIP =
  "inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-small font-medium text-fg no-underline hover:bg-surface-muted " +
  "aria-[current]:border-brand-border aria-[current]:bg-brand-soft aria-[current]:font-semibold aria-[current]:text-link";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Every published article, newest first, nine to a page (`?khuudas=<n>`).
 * `?duureg=<slug>` keeps the articles about one district; the filter lists
 * only the districts that have one, and its links go back to the first page.
 */
export default async function ArticlesPage({ searchParams }: Props) {
  const params = await searchParams;
  const wanted = params[DISTRICT_PARAM];
  const district = typeof wanted === "string" ? getDistrict(wanted) : undefined;
  const articles = await getArticles();
  const shown = district ? articlesOfDistrict(articles, district.code) : articles;
  const { items, page, pageCount, offset } = pageOf(shown, params[PAGE_PARAM]);
  const pageHref = (n: number) => {
    const query = new URLSearchParams();
    if (district) query.set(DISTRICT_PARAM, district.slug);
    if (n > 1) query.set(PAGE_PARAM, String(n));
    return query.size > 0 ? `/posts?${query}` : "/posts";
  };
  const filters = districtsWithArticles(articles, DISTRICTS.map((d) => d.code)).flatMap((code) => getDistrict(code) ?? []);
  // A district with no article is still named while it is the one asked for.
  if (district && !filters.includes(district)) filters.push(district);

  return (
    <div className="grid gap-8">
      <PageHead scope={scopeLabel(district)} title="Нийтлэл">
        <p className="m-0 max-w-[65ch]">
          Сайтын өгөгдлөөс гаргасан тойм, тайлбар. Нийтлэл дэх тоо бүр тухайн нийтлэлд заасан өдрийн өгөгдлөөс
          тооцогдсон бөгөөд холбогдох хуудаснаас нь шалгаж болно.
        </p>
      </PageHead>
      {filters.length > 0 ? (
        <nav aria-label="Нийтлэлийг дүүргээр шүүх">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            <li>
              <NextLink href="/posts" className={CHIP} aria-current={district ? undefined : "true"}>
                Бүгд
              </NextLink>
            </li>
            {filters.map((d) => (
              <li key={d.code}>
                <NextLink
                  href={`/posts?${DISTRICT_PARAM}=${d.slug}`}
                  className={CHIP}
                  aria-current={d.code === district?.code ? "true" : undefined}
                >
                  {d.name} дүүрэг
                </NextLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {shown.length === 0 ? (
        <div className={cx(CARD, "grid gap-2 text-small text-fg-muted")}>
          <p className="m-0">{district ? `${district.name} дүүргийн тухай нийтлэл хараахан алга.` : "Нийтлэл хараахан алга."}</p>
          {district && articles.length > 0 ? (
            <p className="m-0">
              <Link href="/posts" block>
                Бүх нийтлэл
              </Link>
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((article, index) => (
              <ArticleCard key={article.slug} article={article} index={offset + index} />
            ))}
          </ul>
          <Pagination page={page} pageCount={pageCount} href={pageHref} label="Нийтлэлийн хуудаслалт" />
        </>
      )}
    </div>
  );
}
