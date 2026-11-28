/**
 * The home page's first hero, kept as a component: the tinted band with the heading, the chain of what
 * links to what, the two calls to action and the trial-data note, then the four metrics and the sources
 * line. The page renders HomeHeroPhoto now; this takes the same props (home-hero.ts), so putting it back
 * is a change of one name in src/app/page.tsx.
 */
import { ArrowRight, Database, FileQuestion, Landmark, MapPin, MousePointer2, Users } from "lucide-react";
import NextLink from "next/link";
import { Amount } from "@/components/amount";
import { buttonLinkClass } from "@/components/button";
import { HOME_BLEED, HOME_SOURCES, type HomeHeroProps } from "@/components/home-hero";
import { cx } from "@/lib/cx";
import { CITY_PATH } from "@/lib/provinces";

/** What the site links to what, from a district down to the document behind a fact. */
const CHAIN = ["Дүүрэг бүрийн төсөл", "Төсөл бүрийн тендер", "Тендер бүрийн баримт", "Баримт бүрийн эх сурвалж"];

export function HomeHeroClassic({ aimagCount, districtNames, aimagsWithData: _aimagsWithData, projectCount, supplierCount, incompleteCount, listedCount, total }: HomeHeroProps) {
  const metrics = [
    ...(total
      ? [{ icon: Landmark, label: total.label, value: <Amount value={total.amountMnt} size="lg" compact className="text-h3 font-bold" /> }]
      : []),
    { icon: Database, label: "Бүртгэлтэй төсөл", value: projectCount },
    { icon: Users, label: "Нийлүүлэгч, оролцогч", value: supplierCount },
    { icon: FileQuestion, label: "Мэдээлэл дутуу төсөл", value: `${incompleteCount} / ${listedCount}` },
  ];

  return (
    <>
      <div className={cx(HOME_BLEED, "-mt-6 grid gap-8 pt-10 pb-10 before:border-b before:border-line before:bg-[radial-gradient(75rem_25rem_at_80%_-10%,var(--brand-soft),transparent_60%)] sm:-mt-8 sm:pt-16 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end")}>
        <div className="grid gap-5 sm:gap-6">
          <p className="m-0 inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg-muted">
            <MapPin aria-hidden="true" size={14} className="text-link" /> Монгол улс · {aimagCount} аймаг, нийслэл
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
        {districtNames.length > 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-brand-border bg-brand-soft p-4">
            <Database aria-hidden="true" size={20} className="mt-0.5 flex-none text-link" />
            <div className="grid gap-1">
              <p className="m-0 text-small font-semibold">Туршилтын өгөгдөлтэй</p>
              <p className="m-0 text-caption text-fg-muted tabular-nums">
                Одоогоор Улаанбаатарын {districtNames.join(", ")} дүүргийн {projectCount} төслийн
                мэдээлэл бүртгэгдсэн.
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <dl className={cx(HOME_BLEED, "m-0 grid grid-cols-2 gap-x-4 before:border-b before:border-line md:grid-cols-4 md:gap-x-0 md:divide-x md:divide-line")}>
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
      <p className={cx(HOME_BLEED, "m-0 py-2 text-caption text-fg-muted before:border-b before:border-line before:bg-surface-muted")}>{HOME_SOURCES}</p>
    </>
  );
}
