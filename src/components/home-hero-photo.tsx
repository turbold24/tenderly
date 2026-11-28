/**
 * The home page's hero. Left: the question, what the site does, the two calls to action and three
 * counts. Right: a photograph of Ulaanbaatar with the one headline total set on it in an ink card. The
 * figure and its unit are set apart ("82.25" over "тэрбум ₮"), so the card keeps its width when more
 * districts and aimags are added and the unit grows to их наяд. The sources line closes the band.
 *
 * The first design is kept as HomeHeroClassic (home-hero-classic.tsx), with the same props.
 *
 * Photograph: Bree Evans on Unsplash, under the Unsplash License (src/assets/home/ulaanbaatar-sunset.jpg).
 */
import { ArrowDown, ArrowRight } from "lucide-react";
import Image from "next/image";
import NextLink from "next/link";
import heroPhoto from "@/assets/home/ulaanbaatar-sunset.jpg";
import { buttonLinkClass } from "@/components/button";
import { HOME_BLEED, HOME_SOURCES, type HomeHeroProps } from "@/components/home-hero";
import { cx } from "@/lib/cx";
import { formatMnt, formatMntCompactParts } from "@/lib/format";
import { CITY_PATH } from "@/lib/provinces";

export function HomeHeroPhoto({ aimagCount, districtNames, aimagsWithData, projectCount, supplierCount, incompleteCount, listedCount, total }: HomeHeroProps) {
  const figure = total ? formatMntCompactParts(total.amountMnt) : null;
  // Where the total comes from: the one district by name, otherwise how many districts.
  const districtScope = districtNames.length === 1 ? `${districtNames[0]} дүүрэг` : districtNames.length > 1 ? `${districtNames.length} дүүрэг` : null;
  const scope = [districtScope, aimagsWithData > 0 ? `${aimagsWithData} аймаг` : null].filter(Boolean).join(", ") || null;

  return (
    <>
      <div className={cx(HOME_BLEED, "-mt-6 grid gap-10 pt-10 pb-12 before:border-b before:border-line before:bg-surface sm:-mt-8 sm:pt-16 sm:pb-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-16 xl:gap-18")}>
        <div className="grid gap-8">
          <div className="grid gap-5 sm:gap-6">
            <p className="m-0 inline-flex w-fit items-center rounded-full bg-surface-muted px-3 py-1 text-meta font-medium text-slate-800">
              Монгол улс · {aimagCount} аймаг, нийслэл
            </p>
            <h1 className="m-0 text-h1 text-balance sm:text-display lg:text-display-lg xl:text-display-xl">
              Төсвийн мөнгө <span className="text-brand">хаана хүрч</span> байна вэ?
            </h1>
            {/* Says what is in the data: the capital's districts, and aimags once any has projects. */}
            <p className="m-0 max-w-prose text-fg-muted sm:text-lead">
              Таны амьдарч буй дүүрэгт ямар төсөл хэрэгжиж, төсвийн мөнгө хэрхэн зарцуулагдаж буйг Tenderly эх баримттай
              нь нэг дороос харуулна.{" "}
              {aimagsWithData > 0
                ? `Одоогоор Улаанбаатарын дүүргүүд, ${aimagsWithData} аймгийн төслүүд орсон.`
                : "Одоогоор Улаанбаатарын дүүргийн төслүүд орсон; бусад орон нутгийг шат дараатай нэмнэ."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <NextLink href="#map" className={buttonLinkClass("primary")}>
              Газрын зургийг нээх
              <ArrowDown aria-hidden="true" size={16} />
            </NextLink>
            <NextLink href={CITY_PATH} className={buttonLinkClass("secondary")}>
              Улаанбаатарын өгөгдөл
              <ArrowRight aria-hidden="true" size={16} />
            </NextLink>
          </div>
          <dl className="m-0 flex flex-wrap gap-x-12 gap-y-4 border-t border-line pt-6">
            <div className="grid">
              <dt className="text-meta text-fg-muted">Бүртгэлтэй төсөл</dt>
              <dd className="order-first m-0 text-amount-lg tabular-nums">{projectCount}</dd>
            </div>
            <div className="grid">
              <dt className="text-meta text-fg-muted">Нийлүүлэгч, оролцогч</dt>
              <dd className="order-first m-0 text-amount-lg tabular-nums">{supplierCount}</dd>
            </div>
            {/* The gap tone: information missing, not a problem. */}
            <div className="grid text-data-gap-text">
              <dt className="text-meta">Мэдээлэл дутуу төсөл</dt>
              <dd className="order-first m-0 text-amount-lg whitespace-nowrap tabular-nums">
                {incompleteCount} / {listedCount}
              </dd>
            </div>
          </dl>
        </div>

        <figure className="m-0 grid gap-3">
          <div className="relative">
            <Image
              src={heroPhoto}
              alt="Улаанбаатар хот нар жаргах үед: төвийн барилгууд, цаана нь гэр хорооллын толгод"
              placeholder="blur"
              preload
              sizes="(min-width: 1280px) 552px, (min-width: 1024px) 45vw, 100vw"
              className="block aspect-[4/3] h-auto w-full rounded-xl object-cover object-[40%_60%] lg:aspect-[5/5.4]"
            />
            {total && figure ? (
              <dl className="absolute bottom-4 left-4 m-0 grid max-w-[calc(100%-2rem)] gap-2 rounded-xl bg-ink px-5 py-4 text-on-ink shadow-float sm:bottom-5 sm:left-5 sm:max-w-[calc(100%-2.5rem)] sm:px-6 sm:py-5">
                <dt className="text-meta text-on-ink-muted">
                  {total.label}
                  {scope ? ` · ${scope}` : null}
                </dt>
                <dd className="m-0 flex flex-wrap items-baseline gap-x-2.5 tabular-nums" title={formatMnt(total.amountMnt)}>
                  <span className="text-display leading-none lg:text-display-lg lg:leading-none">{figure.figure}</span>
                  <span className="text-h3 font-medium whitespace-nowrap text-brand-on-ink">{figure.unit}</span>
                  <span className="sr-only"> ({formatMnt(total.amountMnt)})</span>
                </dd>
              </dl>
            ) : null}
          </div>
          <figcaption className="text-caption font-normal text-fg-muted">Зураг: Bree Evans / Unsplash</figcaption>
        </figure>
      </div>
      <p className={cx(HOME_BLEED, "m-0 py-2 text-caption text-fg-muted before:border-b before:border-line before:bg-surface-muted")}>{HOME_SOURCES}</p>
    </>
  );
}
