import type { Metadata } from "next";
import { ArticleCard } from "@/components/article-card";
import { CARD } from "@/components/card";
import { PageHead } from "@/components/page-head";
import { getArticles } from "@/lib/articles";
import { cx } from "@/lib/cx";

export const metadata: Metadata = {
  title: "Нийтлэл",
  description: "Улаанбаатарын дүүргүүдийн төсвийн хөрөнгө оруулалтын өгөгдлийн тойм, тайлбар.",
};

/** Every published article, newest first. */
export default async function ArticlesPage() {
  const articles = await getArticles();
  return (
    <div className="grid gap-8">
      <PageHead scope="Улаанбаатар хот" title="Нийтлэл">
        <p className="m-0 max-w-[65ch]">
          Сайтын өгөгдлөөс гаргасан тойм, тайлбар. Нийтлэл дэх тоо бүр тухайн нийтлэлд заасан өдрийн өгөгдлөөс
          тооцогдсон бөгөөд холбогдох хуудаснаас нь шалгаж болно.
        </p>
      </PageHead>
      {articles.length === 0 ? (
        <p className={cx(CARD, "m-0 text-small text-fg-muted")}>Нийтлэл хараахан алга.</p>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </ul>
      )}
    </div>
  );
}
