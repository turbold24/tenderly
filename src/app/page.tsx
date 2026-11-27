import { ArrowRight, Database, FileQuestion, Landmark, MapPin, MousePointer2, Users } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties } from "react";
import { Amount } from "@/components/amount";
import { ArticleCard } from "@/components/article-card";
import { buttonLinkClass } from "@/components/button";
import { FeaturedProjects } from "@/components/featured-projects";
import { Link } from "@/components/link";
import { type MapProvince, ProvinceMap } from "@/components/province-map";
import { getLatestArticles } from "@/lib/articles";
import { budgetTotals } from "@/lib/budget/effective";
import { cx } from "@/lib/cx";
import { districtSummaries } from "@/lib/data/district-summaries";
import { projectListItems } from "@/lib/data/project-items";
import { getProjectList, getSupplierRows } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { DISTRICTS, districtPath } from "@/lib/districts";
import { AMOUNT_SCOPE, BUDGET_LEVEL } from "@/lib/labels";
import { PROVINCE_MAP } from "@/lib/province-map";
import { CAPITAL_SLUG, CITY_PATH, PROVINCES, provinceGenitive, provinceLabel, provincePath } from "@/lib/provinces";

const HOW = [
  { title: "Орон нутгаа сонгох", text: "Газрын зураг дээрээс аймаг эсвэл нийслэлээ сонгоно." },
  { title: "Дүүрэг, төслийг нээх", text: "Өгөгдөл нь орсон дүүргийн төсөл, тендерийн бүртгэлийг нээнэ." },
  { title: "Мөнгөний мөрийг шалгах", text: "Төсвөөс санхүүжилт хүртэлх алхам бүрийг эх баримттай нь харьцуулна." },
];

/** What the site links to what, from a district down to the document behind a fact. */
const CHAIN = ["Дүүрэг бүрийн төсөл", "Төсөл бүрийн тендер", "Тендер бүрийн баримт", "Баримт бүрийн эх сурвалж"];

/**
 * A band as wide as the window inside the page's column: the content keeps the column, the background and
 * borders (set with `before:`) run edge to edge. The body clips the overflow (globals.css).
 */
const BLEED = "relative isolate before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:content-['']";

/** The national home: what the site is, the map of the 21 aimags and the capital, the largest projects and the latest articles. */
export default async function HomePage() {
  const [projects, supplierRows, articles] = await Promise.all([getProjectList(), getSupplierRows(), getLatestArticles(3)]);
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
  // One budget level's total: levels are never added together, so with several the label names the level.
  const total = totals[0];
  const incomplete = items.filter((item) => item.steps.some((step) => step !== "FOUND")).length;
  const metrics = [
    ...(total
      ? [
          {
            icon: Landmark,
            label: totals.length > 1 ? `${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[total.level].toLowerCase()}` : AMOUNT_SCOPE.TOTAL_COST,
            value: <Amount value={total.totalMnt} size="lg" compact className="text-h3 font-bold" />,
          },
        ]
      : []),
    { icon: Database, label: "Бүртгэлтэй төсөл", value: projects.length },
    { icon: Users, label: "Нийлүүлэгч, оролцогч", value: buildSuppliers(supplierRows).length },
    { icon: FileQuestion, label: "Мэдээлэл дутуу төсөл", value: `${incomplete} / ${items.length}` },
  ];

  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="td-rise grid">
        <div className={cx(BLEED, "-mt-6 grid gap-8 pt-10 pb-10 before:border-b before:border-line before:bg-[radial-gradient(75rem_25rem_at_80%_-10%,var(--brand-soft),transparent_60%)] sm:-mt-8 sm:pt-16 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end")}>
          <div className="grid gap-5 sm:gap-6">
            <p className="m-0 inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg-muted">
              <MapPin aria-hidden="true" size={14} className="text-link" /> Монгол улс · {PROVINCES.length - 1} аймаг, нийслэл
            </p>
            <h1 className="m-0 max-w-[24ch] text-h1 sm:text-display lg:text-display-lg">
              Төсвийн мөнгө <span className="text-link">хаана хүрч</span> байна вэ?
            </h1>
            {/* The site holds district projects of the capital only: the text promises no national breakdown. */}
            <p className="m-0 max-w-prose text-fg-muted sm:text-lead">
              Таны амьдарч буй дүүрэгт ямар төсөл хэрэгжиж, төсвийн мөнгө хэрхэн зарцуулагдаж буйг Tenderly эх баримттай
              нь нэг дороос харуулна. Одоогоор Улаанбаатарын дүүргийн төслүүд орсон; бусад орон нутгийг шат дараатай нэмнэ.
            </p>
            <ol aria-label="Сайтын өгөгдлийн холбоос" className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-2 p-0">
              {CHAIN.map((link, index) => (
                <li key={link} className="flex items-center gap-2">
                  {index > 0 ? <ArrowRight aria-hidden="true" size={14} className="text-fg-muted" /> : null}
                  <span className="rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-caption font-medium">{link}</span>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              <NextLink href="#map" className={buttonLinkClass("primary")}>
                Газрын зургийг нээх
                <MousePointer2 aria-hidden="true" size={16} />
              </NextLink>
              <NextLink href={CITY_PATH} className={buttonLinkClass("secondary")}>
                Улаанбаатарын өгөгдөл
                <ArrowRight aria-hidden="true" size={16} />
              </NextLink>
            </div>
          </div>
          {/*{activeDistricts.length > 0 ? (*/}
          {/*  <div className="flex items-start gap-3 rounded-xl border border-brand-border bg-brand-soft p-4">*/}
          {/*    <Database aria-hidden="true" size={20} className="mt-0.5 flex-none text-link" />*/}
          {/*    <div className="grid gap-1">*/}
          {/*      <p className="m-0 text-small font-semibold">Туршилтын өгөгдөлтэй</p>*/}
          {/*      <p className="m-0 text-caption text-fg-muted tabular-nums">*/}
          {/*        Одоогоор Улаанбаатарын {activeDistricts.map((s) => s.district.name).join(", ")} дүүргийн {projects.length} төслийн*/}
          {/*        мэдээлэл бүртгэгдсэн.*/}
          {/*      </p>*/}
          {/*    </div>*/}
          {/*  </div>*/}
          {/*) : null}*/}
        </div>

        <dl className={cx(BLEED, "m-0 grid grid-cols-2 gap-x-4 before:border-b before:border-line md:grid-cols-4 md:gap-x-0 md:divide-x md:divide-line")}>
          {metrics.map((m) => (
            <div key={m.label} className="flex items-center gap-3 py-4 sm:py-5 md:px-6 md:first:pl-0">
              {/* No room for the icon beside an amount in a phone's two columns. */}
              <span className="hidden size-10 flex-none place-items-center rounded-lg bg-brand-soft text-link sm:grid">
                <m.icon aria-hidden="true" size={18} />
              </span>
              <div className="grid min-w-0">
                <dd className="order-first m-0 text-h3 font-bold tabular-nums">{m.value}</dd>
                <dt className="text-caption text-fg-muted">{m.label}</dt>
              </div>
            </div>
          ))}
        </dl>
        <p className={cx(BLEED, "m-0 py-2 text-caption text-fg-muted before:border-b before:border-line before:bg-surface-muted")}>
          Эх сурвалж: Шилэн данс · Цахим худалдан авах ажиллагааны систем (tender.gov.mn) · Төсвийн баримт
        </p>
      </div>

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
