/**
 * The home page's hero, third design: the finding first. Left: the question, what the site does, the two
 * calls to action and three counts. Right: how many projects have a step without data, set large in the
 * gap tone, over one real project's money trail with the step that is missing drawn as missing. So the
 * first screen shows what the site does instead of a photograph.
 *
 * Takes HomeHeroProps and one more thing, the example project. HomeHeroPhoto (home-hero-photo.tsx) and
 * HomeHeroClassic (home-hero-classic.tsx) are kept.
 */
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import NextLink from "next/link";
import { Badge } from "@/components/badge";
import { buttonLinkClass } from "@/components/button";
import { card } from "@/components/card";
import { HOME_BLEED, HOME_SOURCES, type HomeHeroProps } from "@/components/home-hero";
import type { SearchStatus } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { formatMnt, formatMntCompact } from "@/lib/format";
import { STEP_LABELS } from "@/lib/labels";
import { NO_INFO, STEPS } from "@/lib/steps";

export type HeroExample = {
  slug: string;
  id: string;
  name: string;
  place: string;
  amountLabel: string;
  amountMnt: bigint | null;
  /** The four step states, in STEPS order. */
  steps: (SearchStatus | null)[];
};

export function HomeHeroTrail({
  aimagCount,
  districtNames,
  projectCount,
  supplierCount,
  incompleteCount,
  listedCount,
  total,
  example,
}: HomeHeroProps & { example: HeroExample | null }) {
  const scope = districtNames.length === 1 ? `${districtNames[0]} дүүрэг` : districtNames.length > 1 ? `${districtNames.length} дүүрэг` : null;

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
            <p className="m-0 max-w-prose text-fg-muted sm:text-lead">
              Төсөл бүрийн мөнгийг төсвөөс тендер, гэрээ, санхүүжилт хүртэл эх баримттай нь дагана. Одоогоор Улаанбаатарын
              дүүргийн төслүүд орсон; бусад орон нутгийг шат дараатай нэмнэ.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {example ? (
              <NextLink href={`/tusul/${example.slug}`} className={buttonLinkClass("primary")}>
                Жишээ төслийг нээх
                <ArrowRight aria-hidden="true" size={16} />
              </NextLink>
            ) : null}
            <NextLink href="#map" className={buttonLinkClass(example ? "secondary" : "primary")}>
              Газрын зургийг нээх
              <ArrowDown aria-hidden="true" size={16} />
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
            {total ? (
              <div className="grid">
                <dt className="text-meta text-fg-muted">
                  {total.label}
                  {scope ? ` · ${scope}` : null}
                </dt>
                <dd className="order-first m-0 text-amount-lg whitespace-nowrap tabular-nums" title={formatMnt(total.amountMnt)}>
                  {formatMntCompact(total.amountMnt)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="grid gap-3">
          {/* The gap tone: information missing, not a problem. */}
          <div className="grid gap-2 rounded-xl border border-dashed border-data-gap-border bg-data-gap-bg px-5 py-5 text-data-gap-text sm:px-7 sm:py-6">
            <p className="m-0 flex flex-wrap items-baseline gap-x-3 tabular-nums">
              <span className="text-display leading-none lg:text-display-xl lg:leading-none">{incompleteCount}</span>
              <span className="text-h2 font-medium">/ {listedCount} төсөл</span>
            </p>
            <p className="m-0 max-w-prose text-small">
              Мөнгөний мөрийн нэг буюу хэд хэдэн алхмын мэдээлэл олдоогүй. Мэдээлэл дутуу байгаа нь зөрчлийн нотолгоо биш.
            </p>
          </div>

          {example ? (
            <article className={card("td-line relative grid gap-4 shadow-float", { pad: "md", hover: "brand" })}>
              <div className="flex items-center justify-between gap-3 text-caption font-medium text-fg-muted">
                <span className="tracking-wider text-link uppercase">Жишээ төсөл</span>
                <span className="tabular-nums">{example.id}</span>
              </div>
              <div className="grid gap-1">
                <h2 className="m-0 text-h4">
                  <NextLink
                    href={`/tusul/${example.slug}`}
                    className="rounded-[2px] text-fg no-underline after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:text-link"
                  >
                    {example.name}
                  </NextLink>
                </h2>
                <p className="m-0 text-caption font-normal text-fg-muted">{example.place}</p>
              </div>
              <ol className="m-0 grid list-none p-0">
                {STEPS.map((step, index) => {
                  const state = example.steps[index] ?? null;
                  const found = state === "FOUND";
                  const last = index === STEPS.length - 1;
                  return (
                    <li key={step.key} className="td-rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3" style={{ "--i": index + 3 } as CSSProperties}>
                      <span aria-hidden="true" className="flex flex-col items-center self-stretch">
                        <span
                          className={cx(
                            "mt-[3px] size-3.5 flex-none rounded-full border-2",
                            found ? "border-brand bg-brand" : "border-dashed border-data-gap-border bg-surface",
                          )}
                        />
                        {last ? null : (
                          <span className={cx("-mb-[3px] w-0 flex-1 border-l-2", example.steps[index + 1] === "FOUND" ? "border-brand" : "border-dashed border-data-gap-border")} />
                        )}
                      </span>
                      <span className={cx("grid gap-0.5", last ? "" : "pb-5")}>
                        <span className={cx("text-small font-semibold", found ? "text-fg" : "text-data-gap-text")}>
                          {step.number}. {STEP_LABELS[step.key]}
                        </span>
                        {index === 0 && example.amountMnt !== null ? (
                          <span className="text-caption font-normal text-fg-muted tabular-nums">
                            {example.amountLabel}: {formatMnt(example.amountMnt)}
                          </span>
                        ) : null}
                      </span>
                      <span>{state ? <Badge state={state} /> : <span className="text-caption text-fg-muted">{NO_INFO.label}</span>}</span>
                    </li>
                  );
                })}
              </ol>
              <span className="flex items-center justify-between border-t border-line pt-3 text-small font-semibold text-link">
                Төслийн дэлгэрэнгүй <ArrowUpRight aria-hidden="true" size={16} />
              </span>
            </article>
          ) : null}
        </div>
      </div>
      <p className={cx(HOME_BLEED, "m-0 py-2 text-caption text-fg-muted before:border-b before:border-line before:bg-surface-muted")}>{HOME_SOURCES}</p>
    </>
  );
}
