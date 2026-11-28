import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { ArticleCard } from "@/components/article-card";
import { FeaturedProjects } from "@/components/featured-projects";
import type { HomeHeroProps } from "@/components/home-hero";
import { HomeHeroPhoto } from "@/components/home-hero-photo";
import { Link } from "@/components/link";
import { NearMe } from "@/components/near-me";
import { type MapProvince, ProvinceMap } from "@/components/province-map";
import { getLatestArticles } from "@/lib/articles";
import { budgetTotals } from "@/lib/budget/effective";
import { districtSummaries } from "@/lib/data/district-summaries";
import { projectListItems } from "@/lib/data/project-items";
import { getProjectList, getSupplierRows } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { DISTRICTS, districtPath, AIMAGS, DISTRICT_CODES } from "@/lib/districts";
import { AMOUNT_SCOPE, BUDGET_LEVEL } from "@/lib/labels";
import { PROVINCE_MAP } from "@/lib/province-map";
import { CAPITAL_SLUG, PROVINCES, provinceGenitive, provinceLabel, provincePath } from "@/lib/provinces";

const HOW = [
  { title: "Орон нутгаа сонгох", text: "Газрын зураг дээрээс аймаг эсвэл нийслэлээ сонгоно." },
  { title: "Дүүрэг, төслийг нээх", text: "Өгөгдөл нь орсон дүүргийн төсөл, тендерийн бүртгэлийг нээнэ." },
  { title: "Мөнгөний мөрийг шалгах", text: "Төсвөөс санхүүжилт хүртэлх алхам бүрийг эх баримттай нь харьцуулна." },
];

/** The national home: what the site is, the way to the reader's own khoroo, the map of the 21 aimags and the capital, the largest projects and the latest articles. */
export default async function HomePage() {
  const [projects, supplierRows, articles] = await Promise.all([getProjectList("all"), getSupplierRows("all"), getLatestArticles(3)]);
  const { resolved, items } = projectListItems(projects);
  const activeDistricts = districtSummaries(projects).filter((s) => s.projectCount > 0);
  // The whole country's, for the hero. A province's own are its projects': the capital's are its nine districts'.
  const totals = budgetTotals(resolved.map((r) => r.budgets), "TOTAL_COST");
  const activeAimags = AIMAGS.filter((a) => projects.some((p) => p.districtCode === a.code));
  const provinces: MapProvince[] = PROVINCES.map((p) => {
    const capital = p.slug === CAPITAL_SLUG;
    const own = resolved.filter((r) => (capital ? DISTRICT_CODES.includes(r.project.districtCode) : r.project.districtCode === p.code));
    const ownTotals = budgetTotals(own.map((r) => r.budgets), "TOTAL_COST");
    return {
      slug: p.slug,
      name: p.name,
      label: provinceLabel(p),
      genitive: provinceGenitive(p),
      note: capital ? `Нийслэл · ${DISTRICTS.length} дүүрэг` : `Аймгийн төв: ${p.centre}`,
      projectCount: own.length,
      href: provincePath(p.slug),
      totals: ownTotals.map((t) => ({
        label: ownTotals.length > 1 ? `${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}` : AMOUNT_SCOPE.TOTAL_COST,
        amountMnt: t.totalMnt.toString(),
      })),
      districts: capital ? activeDistricts.map((s) => ({ name: s.district.name, href: districtPath(s.district) })) : [],
    };
  });
  // One budget level's total: levels are never added together, so with several the label names the level.
  const total = totals[0];
  const incomplete = items.filter((item) => item.steps.some((step) => step !== "FOUND")).length;
  // The hero's facts. HomeHeroClassic (components/home-hero-classic.tsx), the first design, takes the same props.
  const hero: HomeHeroProps = {
    aimagCount: PROVINCES.length - 1,
    districtNames: activeDistricts.map((s) => s.district.name),
    aimagsWithData: activeAimags.length,
    projectCount: projects.length,
    supplierCount: buildSuppliers(supplierRows).length,
    incompleteCount: incomplete,
    listedCount: items.length,
    total: total
      ? {
          label: totals.length > 1 ? `${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[total.level].toLowerCase()}` : AMOUNT_SCOPE.TOTAL_COST,
          amountMnt: total.totalMnt,
        }
      : null,
  };

  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="td-rise grid">
        <HomeHeroPhoto {...hero} />
      </div>

      <NearMe
        districts={DISTRICTS.map((d) => ({
          code: d.code,
          slug: d.slug,
          name: d.name,
          khorooCount: d.khorooCount,
          hasData: activeDistricts.some((s) => s.district.code === d.code),
        }))}
      />

      <section id="map" aria-labelledby="map-title" className="td-rise grid scroll-mt-20 gap-4" style={{ "--i": 1 } as CSSProperties}>
        <div className="grid gap-1">
          <p className="m-0 text-caption font-semibold tracking-wider text-link uppercase">Үндэсний тойм</p>
          <h2 id="map-title" className="m-0 text-h2">
            Аймаг, хотоо сонгоно уу
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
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
            <p className="m-0 max-w-prose text-small text-fg-muted">Сайтын өгөгдлөөс гаргасан тойм, тайлбар.</p>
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
