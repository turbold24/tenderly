import { ArrowRight, MapPin } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties } from "react";
import { ArticleCard } from "@/components/article-card";
import { buttonLinkClass } from "@/components/button";
import { DistrictCard } from "@/components/district-card";
import { FeaturedProjects } from "@/components/featured-projects";
import { Link } from "@/components/link";
import { MoneyPipeline } from "@/components/money-pipeline";
import { getLatestArticles } from "@/lib/articles";
import { districtSummaries } from "@/lib/data/district-summaries";
import { projectListItems } from "@/lib/data/project-items";
import { getProjectList, getSiteCounts } from "@/lib/data/queries";
import { DISTRICTS, districtPath } from "@/lib/districts";
import { stepCounts } from "@/lib/steps";

/** The city home: what the site is, the nine districts, the latest articles and how a project's money is followed. */
export default async function HomePage() {
  const [projects, counts, articles] = await Promise.all([getProjectList(), getSiteCounts(), getLatestArticles(3)]);
  const summaries = districtSummaries(projects);
  const { items } = projectListItems(projects);
  const active = summaries.filter((s) => s.projectCount > 0);
  const only = active.length === 1 ? active[0]!.district : null;

  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="td-rise grid gap-4 sm:gap-5 sm:pt-4">
        <p className="m-0 inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg-muted">
          <MapPin aria-hidden="true" size={14} className="text-link" /> Улаанбаатар хот · {DISTRICTS.length} дүүрэг
        </p>
        <h1 className="m-0 max-w-[22ch] text-h1 sm:text-display">Улаанбаатарын дүүргүүдийн төсвийн мөр</h1>
        <p className="m-0 max-w-[60ch] text-fg-muted sm:text-[18px] sm:leading-7">
          Tenderly дүүргийн төсвөөр санхүүжих төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл мөрдөж,
          мэдээлэл бүрийг эх баримттай нь холбоно.
        </p>
        <div className="flex flex-wrap gap-3">
          {only ? (
            <NextLink href={districtPath(only)} className={buttonLinkClass("primary")}>
              {only.name} дүүргийг үзэх
              <ArrowRight aria-hidden="true" size={20} />
            </NextLink>
          ) : (
            <NextLink href="#districts" className={buttonLinkClass("primary")}>
              Дүүрэг сонгох
            </NextLink>
          )}
          <NextLink href="/tusul" className={buttonLinkClass("secondary")}>
            Бүх төсөл
          </NextLink>
        </div>
        <dl className="m-0 mt-2 grid max-w-xl grid-cols-3 gap-6">
          {[
            { label: "Өгөгдөлтэй дүүрэг", value: `${active.length} / ${DISTRICTS.length}` },
            { label: "Төсөл", value: counts.projects },
            { label: "Бүртгэгдсэн гэрээ", value: counts.contracts },
          ].map((stat) => (
            <div key={stat.label} className="grid gap-1">
              <dt className="text-small text-fg-muted">{stat.label}</dt>
              <dd className="m-0 text-amount-lg tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section id="districts" aria-labelledby="districts-title" className="td-rise grid gap-4" style={{ "--i": 1 } as CSSProperties}>
        <div className="grid gap-1">
          <h2 id="districts-title" className="m-0 text-h2">
            Дүүргүүд
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Өгөгдөл нь орсон дүүргийг нээж үзнэ үү. Бусад дүүргийн өгөгдлийг шат дараатай нэмнэ.
          </p>
        </div>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {[...active, ...summaries.filter((s) => s.projectCount === 0)].map((s) => (
            <DistrictCard key={s.district.code} summary={s} />
          ))}
        </ul>
      </section>

      <FeaturedProjects items={items} />

      {articles.length > 0 ? (
        <section aria-labelledby="articles" className="grid gap-4">
          <div className="grid gap-1">
            <h2 id="articles" className="m-0 text-h2">
              Сүүлийн нийтлэл
            </h2>
            <p className="m-0 max-w-[65ch] text-small text-fg-muted">Сайтын өгөгдлөөс гаргасан тойм, тайлбар.</p>
          </div>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article, index) => (
              <ArticleCard key={article.slug} article={article} index={index} headingLevel="h3" />
            ))}
          </ul>
          <p className="m-0">
            <Link href="/posts" block>
              Бүх нийтлэл
              <ArrowRight aria-hidden="true" size={16} className="ml-1" />
            </Link>
          </p>
        </section>
      ) : null}

      <MoneyPipeline counts={stepCounts(items)} total={items.length} />
    </div>
  );
}
