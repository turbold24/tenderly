import { ArrowRight, MapPin } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties } from "react";
import { ArticleCard } from "@/components/article-card";
import { buttonLinkClass } from "@/components/button";
import { FeaturedProjects } from "@/components/featured-projects";
import { Link } from "@/components/link";
import { type MapProvince, ProvinceMap } from "@/components/province-map";
import { getLatestArticles } from "@/lib/articles";
import { budgetTotals } from "@/lib/budget/effective";
import { districtSummaries } from "@/lib/data/district-summaries";
import { projectListItems } from "@/lib/data/project-items";
import { getProjectList, getSiteCounts } from "@/lib/data/queries";
import { DISTRICTS, districtPath } from "@/lib/districts";
import { AMOUNT_SCOPE, BUDGET_LEVEL } from "@/lib/labels";
import { PROVINCE_MAP } from "@/lib/province-map";
import { CAPITAL_SLUG, CITY_PATH, PROVINCES, provinceGenitive, provinceLabel, provincePath } from "@/lib/provinces";

const HOW = [
  { title: "Орон нутгаа сонгох", text: "Газрын зураг дээрээс аймаг эсвэл нийслэлээ сонгоно." },
  { title: "Дүүрэг, төслийг нээх", text: "Өгөгдөл нь орсон дүүргийн төсөл, тендерийн бүртгэлийг нээнэ." },
  { title: "Мөнгөний мөрийг шалгах", text: "Төсвөөс санхүүжилт хүртэлх алхам бүрийг эх баримттай нь харьцуулна." },
];

/** The national home: what the site is, the map of the 21 aimags and the capital, the largest projects and the latest articles. */
export default async function HomePage() {
  const [projects, counts, articles] = await Promise.all([getProjectList(), getSiteCounts(), getLatestArticles(3)]);
  const { resolved, items } = projectListItems(projects);
  const activeDistricts = districtSummaries(projects).filter((s) => s.projectCount > 0);
  // Every district on the site is in the capital, so every project is the capital's.
  const totals = budgetTotals(resolved.map((r) => r.budgets), "TOTAL_COST");
  const provinces: MapProvince[] = PROVINCES.map((p) => {
    const capital = p.slug === CAPITAL_SLUG;
    return {
      slug: p.slug,
      name: p.name,
      label: provinceLabel(p),
      genitive: provinceGenitive(p),
      note: capital ? `Нийслэл · ${DISTRICTS.length} дүүрэг` : `Аймгийн төв: ${p.centre}`,
      projectCount: capital ? projects.length : 0,
      href: provincePath(p.slug),
      totals: capital
        ? totals.map((t) => ({
            label: totals.length > 1 ? `${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}` : AMOUNT_SCOPE.TOTAL_COST,
            amountMnt: t.totalMnt.toString(),
          }))
        : [],
      districts: capital ? activeDistricts.map((s) => ({ name: s.district.name, href: districtPath(s.district) })) : [],
    };
  });
  const withData = provinces.filter((p) => p.projectCount > 0).length;

  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="td-rise grid gap-4 sm:gap-5 sm:pt-4">
        <p className="m-0 inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg-muted">
          <MapPin aria-hidden="true" size={14} className="text-link" /> Монгол улс · {PROVINCES.length - 1} аймаг, нийслэл
        </p>
        <h1 className="m-0 max-w-[22ch] text-h1 sm:text-display">Аймаг, нийслэлийн төсвийн мөр</h1>
        <p className="m-0 max-w-[60ch] text-fg-muted sm:text-[18px] sm:leading-7">
          Tenderly орон нутгийн төсвөөр санхүүжих төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл мөрдөж, мэдээлэл
          бүрийг эх баримттай нь холбоно.
          {activeDistricts.length > 0
            ? ` Одоогоор Улаанбаатарын ${activeDistricts.map((s) => s.district.name).join(", ")} дүүргийн өгөгдөл орсон.`
            : null}
        </p>
        <div className="flex flex-wrap gap-3">
          <NextLink href="#map" className={buttonLinkClass("primary")}>
            Аймаг, хот сонгох
          </NextLink>
          <NextLink href={CITY_PATH} className={buttonLinkClass("secondary")}>
            Улаанбаатарын өгөгдөл
            <ArrowRight aria-hidden="true" size={20} />
          </NextLink>
        </div>
        <dl className="m-0 mt-2 grid max-w-xl grid-cols-3 gap-6">
          {[
            { label: "Өгөгдөлтэй орон нутаг", value: `${withData} / ${provinces.length}` },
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

      <section id="map" aria-labelledby="map-title" className="td-rise grid scroll-mt-20 gap-4" style={{ "--i": 1 } as CSSProperties}>
        <div className="grid gap-1">
          <p className="m-0 text-caption font-semibold tracking-wider text-link uppercase">Үндэсний тойм</p>
          <h2 id="map-title" className="m-0 text-h2">
            Аймаг, хотоо сонгоно уу
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Өгөгдөл нь орсон орон нутгийг дарж нээнэ. Бусад аймгийн өгөгдлийг шат дараатай нэмнэ.
          </p>
        </div>
        <ProvinceMap map={PROVINCE_MAP} provinces={provinces} />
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

      <section aria-labelledby="how" className="grid gap-4 border-t border-line pt-8">
        <h2 id="how" className="m-0 text-h3">
          Хэрхэн ашиглах вэ
        </h2>
        <ol className="m-0 grid list-none gap-6 p-0 md:grid-cols-3">
          {HOW.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span aria-hidden="true" className="text-caption font-semibold text-link tabular-nums">
                0{index + 1}
              </span>
              <div className="grid gap-1">
                <h3 className="m-0 text-h4">{step.title}</h3>
                <p className="m-0 text-small text-fg-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
