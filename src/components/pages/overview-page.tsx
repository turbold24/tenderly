import { Amount } from "@/components/amount";
import { Badge } from "@/components/badge";
import { buttonLinkClass } from "@/components/button";
import { card } from "@/components/card";
import { KhorooMapLegend, KhorooMapSvg } from "@/components/khoroo-map";
import { Link } from "@/components/link";
import { STEP_PARAM } from "@/lib/steps";
import type { SearchStatus } from "@/generated/prisma/enums";
import { budgetTotals } from "@/lib/budget/effective";
import { projectListItems } from "@/lib/data/project-items";
import { getLatestFundingReports, getLatestImportRun, getProjectList, getSupplierRows, scopeOf } from "@/lib/data/queries";
import { SIGNAL_PARAM, signalSummary } from "@/lib/data/signal-summary";
import { buildSuppliers } from "@/lib/data/suppliers";
import { type District, districtPath, unitGenitive, unitLabel } from "@/lib/districts";
import { soumLabel, soumsFromName } from "@/lib/soum";
import { formatDate } from "@/lib/format";
import { fundingAmounts } from "@/lib/funding";
import { hasKhorooMap, khorooMap, khoroosFromName, outerKhoroos } from "@/lib/khoroo";
import { AMOUNT_SCOPE, BUDGET_LEVEL, DISCLAIMER, STEP_LABELS, UNVERIFIED_BASIS } from "@/lib/labels";
import { CATEGORY_PARAM, PROJECT_CATEGORIES } from "@/lib/project-category";
import { RULE_TITLES } from "@/lib/signals/messages";
import { SEARCH_STATES, STATES } from "@/lib/states";
import { NO_INFO, STEPS, type StepKey } from "@/lib/steps";
import { cx } from "@/lib/cx";
import { ArrowRight } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties, ReactNode } from "react";

/** How many rows each "largest" list shows. */
const TOP = 5;

/** A card title that is also the card's link: the whole card is the target. */
const CARD_LINK =
  "rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:decoration-link hover:decoration-2";

type Ranked = { href: string; name: string; meta: string; amountMnt: bigint };

/**
 * One unit's overview: its totals, the four steps, the fired signals, the
 * largest projects and suppliers, and its projects by place: a district's on
 * its khoroo map, an aimag's as a list of soums (there are no soum outlines).
 */
export async function OverviewPage({ district }: { district: District }) {
  const [projects, supplierRows, fundingReports, importRun] = await Promise.all([
    getProjectList(scopeOf(district)),
    getSupplierRows(scopeOf(district)),
    getLatestFundingReports(scopeOf(district)),
    getLatestImportRun(),
  ]);
  // What each project's latest report says was paid; a report whose amounts cannot be read is left out and counted.
  const paid = fundingReports.flatMap((r) => fundingAmounts(r) ?? []);
  const paidTotal = paid.reduce((sum, a) => sum + a.paidMnt, 0n);
  const paidYears = new Set(paid.map((a) => a.year));
  const asOf = formatDate(importRun?.asOfDate);
  const to = (path: string) => districtPath(district, path);
  const aimag = district.kind === "aimag";
  const mapped = hasKhorooMap(district.code);
  const OUTER_KHOROOS = outerKhoroos(district.code);
  const { resolved, items } = projectListItems(projects);

  const totals = budgetTotals(resolved.map((r) => r.budgets), "TOTAL_COST");
  const withoutTotalCost = resolved.filter((r) => !r.budgets.some((b) => b.scope === "TOTAL_COST")).length;
  const withAttention = projects.filter((p) => p.signals.some((s) => s.category === "ATTENTION")).length;
  const signals = signalSummary(projects);
  // Every non-rejected contract, as on the suppliers page.
  const contractTotal = supplierRows.contracts.reduce((sum, c) => sum + c.amountMnt, 0n);

  // Per step: how many projects are in each search state.
  const steps = STEPS.map((step, i) => {
    const counts: Record<SearchStatus | "NONE", number> = { FOUND: 0, SEARCHED_NOT_FOUND: 0, NOT_SEARCHED: 0, NONE: 0 };
    for (const item of items) counts[item.steps[i] ?? "NONE"] += 1;
    return { step, counts };
  });

  const found = (key: StepKey) => steps.find((s) => s.step.key === key)?.counts.FOUND ?? 0;
  // The year is named only when every project is of the same one.
  const years = new Set(items.map((item) => item.fiscalYear));
  const year = years.size === 1 ? [...years][0]! : null;

  // Projects per khoroo, read from the project names as on the map page.
  const khorooCounts = new Map<number, number>();
  let placed = 0;
  for (const p of projects) {
    const numbers = khoroosFromName(p.name, district.khorooCount);
    if (numbers.length > 0) placed += 1;
    for (const n of numbers) khorooCounts.set(n, (khorooCounts.get(n) ?? 0) + 1);
  }
  const centre = new Set(Array.from({ length: district.khorooCount }, (_, i) => i + 1).filter((n) => !OUTER_KHOROOS.has(n)));

  // An aimag's projects per soum, read from the names the same way, most first.
  const soumCounts = new Map<string, number>();
  let inSoum = 0;
  if (aimag) {
    for (const p of projects) {
      const soums = soumsFromName(p.name);
      if (soums.length > 0) inSoum += 1;
      for (const soum of soums) soumCounts.set(soum, (soumCounts.get(soum) ?? 0) + 1);
    }
  }
  const soums = [...soumCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "mn"));

  // Projects per kind of work, most first. Amounts are added only when the district has one budget level.
  const categories = PROJECT_CATEGORIES.map((c) => {
    const mine = items.filter((item) => item.category === c.key);
    return {
      ...c,
      count: mine.length,
      amountMnt: mine.reduce((sum, item) => sum + (item.headline.amountMnt === null ? 0n : BigInt(item.headline.amountMnt)), 0n),
    };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  const largestProjects: Ranked[] = items
    .flatMap((item) =>
      item.headline.amountMnt === null
        ? []
        : [{ href: `/tusul/${item.slug}`, name: item.name, meta: item.id, amountMnt: BigInt(item.headline.amountMnt) }],
    )
    .sort(byAmount)
    .slice(0, TOP);

  const largestSuppliers: Ranked[] = buildSuppliers(supplierRows)
    .filter((s) => s.contracts.length > 0)
    .map((s) => ({
      href: `/niiluulegch/${s.identity.slug}`,
      name: s.name,
      meta: `Гэрээ: ${s.contracts.length} · Гэрээтэй төсөл: ${s.projectCount}`,
      amountMnt: s.contractAmountMnt,
    }))
    .sort(byAmount)
    .slice(0, TOP);

  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="grid gap-6 sm:pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-10">
        <div className="td-rise grid gap-4 sm:gap-5">
          <h1 className="m-0 text-h1 sm:text-display">{unitGenitive(district)} төсвийн мөр</h1>
          {/* Counts of records found, step by step: never "tenders announced" or money paid per contract. */}
          <p className="m-0 max-w-prose text-fg-muted sm:text-lead">
            {unitLabel(district)}т {year === null ? null : <>{year} онд </>}
            <Figure>{projects.length}</Figure> төсөл бүртгэгдсэн
            {totals.length === 1 ? (
              <>
                , нийт төсөвт өртөг нь <Amount value={totals[0]!.totalMnt} compact className="font-semibold text-fg" />
              </>
            ) : null}
            . Үүнээс <Figure>{found("tender")}</Figure> төсөлд тендер, <Figure>{found("contract")}</Figure> төсөлд гэрээ,{" "}
            <Figure>{found("funding")}</Figure> төсөлд санхүүжилтийн мэдээ олдсон.
            {paid.length > 0 ? (
              <>
                {" "}
                Санхүүжилтийн мэдээтэй <Figure>{paid.length}</Figure> төсөлд{paidYears.size === 1 ? ` ${[...paidYears][0]} онд` : ""} нийт{" "}
                <Amount value={paidTotal} compact className="font-semibold text-fg" /> олгосон гэж бүртгэгдсэн.
              </>
            ) : null}
          </p>
          <p className="m-0 max-w-prose text-caption text-fg-muted">
            Эх сурвалж: батлагдсан төсвийн баримт · Цахим худалдан авах ажиллагааны систем (tender.gov.mn) · Шилэн данс
            {asOf ? <> · Өгөгдлийн огноо {asOf}</> : null}. Аль баримт нь орсныг <Link href={to("/burdel")}>Өгөгдлийн бүрдэл</Link>{" "}
            хуудаснаас үзнэ үү. Олгосон мөнгө нь ажлын гүйцэтгэл биш.
          </p>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл эх сурвалжтай нь мөрдөж, шалгах шаардлагатай
            зүйлсийг дохиогоор тэмдэглэнэ.
          </p>
          <div className="flex flex-wrap gap-3">
            <NextLink href={to("/tusul")} className={buttonLinkClass("primary")}>
              Төслүүдийг үзэх
              <ArrowRight aria-hidden="true" size={20} />
            </NextLink>
            <NextLink href="/argachlal" className={buttonLinkClass("secondary")}>
              Аргачлал
            </NextLink>
          </div>
        </div>

        <section aria-labelledby="totals" className="td-rise grid gap-3" style={{ "--i": 1 } as CSSProperties}>
          <h2 id="totals" className="sr-only">
            Нийт дүн
          </h2>
          <div className={card("grid overflow-hidden", { pad: "none" })}>
            <dl className="m-0 grid gap-6 bg-ink p-4 text-on-ink sm:p-6">
              {totals.map((t) => (
                <Stat
                  onInk
                  key={t.level}
                  label={`${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}`}
                  value={<Amount value={t.totalMnt} size="xl" />}
                  note={[
                    `${t.projectCount} төслийн хүчин төгөлдөр дүнгийн нийлбэр`,
                    t.unresolvedCount > 0 ? `дүн нь тодорхойгүй ${t.unresolvedCount} төсөл ороогүй` : null,
                    t.includesUnverified ? "баталгаажаагүй мөр орсон" : null,
                  ]}
                />
              ))}
            </dl>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] border-t border-line sm:grid-cols-2">
              <Stat
                className="p-4 sm:p-6"
                label="Төсөл"
                value={<span className="text-amount-lg tabular-nums">{projects.length}</span>}
              />
              <Stat
                className="border-l border-line p-4 sm:p-6"
                label="Бүртгэгдсэн гэрээний дүн"
                value={
                  supplierRows.contracts.length > 0 ? (
                    <Amount value={contractTotal} size="lg" compact />
                  ) : (
                    <span className="text-small text-fg-muted">Гэрээ бүртгэгдээгүй</span>
                  )
                }
                note={supplierRows.contracts.length > 0 ? [`${supplierRows.contracts.length} гэрээ`] : []}
              />
            </dl>
          </div>
          <p className="m-0 text-small text-fg-muted">
            {STATES.ATTENTION.label} дохиотой төсөл:{" "}
            <span className={cx("tabular-nums", withAttention > 0 && "font-semibold text-fg")}>{withAttention}</span>.{" "}
            {[
              DISCLAIMER,
              withoutTotalCost > 0 ? `${withoutTotalCost} төсөлд нийт төсөвт өртгийн мөр алга.` : null,
              totals.length > 1 ? "Өөр өөр түвшний төсвийг хооронд нь нэмээгүй." : null,
            ]
              .filter((line) => line !== null)
              .join(" ")}
          </p>
        </section>
      </div>

      <section aria-labelledby="trail" className="td-rise grid gap-4" style={{ "--i": 2 } as CSSProperties}>
        <SectionHead id="trail" title="Мөнгөний мөр">
          Төсөл бүрийн мөнгийг дөрвөн алхмаар мөрддөг. Алхам тус бүрд хэдэн төслийн мэдээлэл олдсоныг харуулав; алхам
          дээр дарж тэр төслүүдийг үзнэ үү. Дэлгэрэнгүйг <Link href={to("/burdel")}>Өгөгдлийн бүрдэл</Link> хуудаснаас.
        </SectionHead>
        <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ step, counts }, i) => {
            const rest = ([...SEARCH_STATES, "NONE"] as const).filter((k) => k !== "FOUND" && counts[k] > 0);
            return (
              <li key={step.key} className={card("relative grid content-start gap-3", { hover: "line" })}>
                <h3 className="m-0 flex items-baseline gap-2 text-h4 lg:min-h-11">
                  <span className="text-fg-muted tabular-nums">{step.number}</span>
                  <NextLink href={`${to("/tusul")}?${STEP_PARAM}=${step.key}`} className={CARD_LINK}>
                    {STEP_LABELS[step.key]}
                  </NextLink>
                </h3>
                <p className="m-0 flex items-baseline gap-2">
                  <span className="text-display tabular-nums">{counts.FOUND}</span>
                  <span className="text-small text-fg-muted">/ {items.length} төсөлд олдсон</span>
                </p>
                <Bar share={items.length === 0 ? 0 : (counts.FOUND / items.length) * 100} index={i} />
                <p className="m-0 text-small text-fg-muted tabular-nums">
                  {rest.length === 0
                    ? "Бүх төсөлд олдсон"
                    : rest.map((k) => `${k === "NONE" ? NO_INFO.label : STATES[k].label}: ${counts[k]}`).join(" · ")}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="signals" className="grid gap-4">
        <SectionHead id="signals" title="Илэрсэн дохио">
          Дор хаяж нэг дохио илэрсэн төсөл: {signals.projectCount} / {projects.length}. {DISCLAIMER} Дохио бүр хэдэн
          төсөлд илэрснийг харуулав; дохион дээр дарж тэр төслүүдийг үзнэ үү.
        </SectionHead>
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
          {signals.groups.map((group) => (
            <div key={group.category} className="grid gap-3">
              <h3 className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-h4">
                <Badge state={group.category} />
                <span className="text-small font-normal text-fg-muted tabular-nums">{group.projectCount} төсөлд илэрсэн</span>
              </h3>
              {group.rows.length === 0 ? (
                <p className={card("m-0 text-small text-fg-muted")}>Энэ ангиллын дохио илрээгүй.</p>
              ) : (
                <ol className={card("m-0 grid list-none gap-4")}>
                  {group.rows.map((row, i) => (
                    <li key={row.ruleId} className="relative grid gap-1.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
                      <div className="flex items-baseline justify-between gap-4">
                        <NextLink
                          href={`${to("/tusul")}?${SIGNAL_PARAM}=${row.ruleId}`}
                          className={cx(CARD_LINK, "min-w-0 break-words font-semibold after:rounded-none")}
                        >
                          {RULE_TITLES[row.ruleId] ?? row.ruleId}
                        </NextLink>
                        <span className="shrink-0 text-right tabular-nums">
                          <span className="font-semibold">{row.projectCount}</span>{" "}
                          <span className="text-small text-fg-muted">төсөл</span>
                        </span>
                      </div>
                      <Bar share={(row.projectCount / projects.length) * 100} index={i} />
                      {row.unverifiedCount > 0 ? (
                        <span className="text-small text-fg-muted tabular-nums">
                          {UNVERIFIED_BASIS}: {row.unverifiedCount}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
        <MoreLink href={`${to("/burdel")}#coverage-signals`}>Дохио бүр хэдэн төсөлд тооцогдсоныг үзэх</MoreLink>
      </section>

      {/* Four ways into the district's projects, two abreast from 1024px. */}
      <div className="grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-12">
        {aimag ? (
          <section aria-labelledby="map" className="grid gap-4">
            <SectionHead id="map" title="Сумаар">
              Төслийн нэрээс уншсан сумаар нь ({inSoum} / {projects.length} төсөл). Нэрэнд нь сум бичигдээгүй төсөл энд ороогүй.
            </SectionHead>
            {soums.length > 0 ? (
              <ul className={card("m-0 grid list-none gap-0 p-0")}>
                {soums.map(([soum, count]) => (
                  <li key={soum} className="flex items-baseline justify-between gap-4 border-t border-line px-4 py-2 first:border-t-0 sm:px-6">
                    <span className="font-medium">{soumLabel(soum)}</span>
                    <span className="text-small text-fg-muted tabular-nums">{count} төсөл</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={card("m-0 text-small text-fg-muted")}>Төслийн нэрэнд сум бичигдээгүй.</p>
            )}
            <MoreLink href={to("/tusul")}>Төслүүдийг сумаар шүүх</MoreLink>
          </section>
        ) : (
        <section aria-labelledby="map" className="grid gap-4">
          <SectionHead id="map" title="Хороогоор">
            Төслийн нэрээс уншсан хороогоор нь будсан ({placed} / {projects.length} төсөл). Хороон дээр дарж төслүүдийг
            нь үзнэ үү.
          </SectionHead>
          {mapped ? (
            <figure className={card("m-0 grid gap-4")}>
              <KhorooMapSvg
                map={khorooMap(district.code, 1000, centre)}
                counts={khorooCounts}
                label={`${unitGenitive(district)} ${OUTER_KHOROOS.size > 0 ? "төвийн хороод" : "хороод"}, төслийн тоогоор будсан`}
                fontSize={OUTER_KHOROOS.size > 0 ? 17 : 28}
                hrefBase={to("/gazriin-zurag")}
              />
              <figcaption className="grid gap-3">
                <KhorooMapLegend />
                <span className="text-small text-fg-muted">
                  {OUTER_KHOROOS.size > 0
                    ? `Төвийн ${centre.size} хороо. Захын ${OUTER_KHOROOS.size} том хороо бүтэн зурагт бий.`
                    : `Дүүргийн ${centre.size} хороо.`}
                </span>
              </figcaption>
            </figure>
          ) : (
            <p className={card("m-0 text-small text-fg-muted")}>Энэ дүүргийн хорооны хилийн зураг хараахан алга.</p>
          )}
          <MoreLink href={to("/gazriin-zurag")}>Газрын зураг нээх</MoreLink>
        </section>
        )}

        <section aria-labelledby="categories" className="grid gap-4">
          <SectionHead id="categories" title="Төслийн ангиллаар">
            Төслийн нэрээс уншсан ажлын төрлөөр. Албан ёсны ангилал биш; ангилал дээр дарж төслүүдийг нь үзнэ үү.
          </SectionHead>
          <ol className={card("m-0 grid list-none gap-4")}>
            {categories.map((c, i) => (
              <li key={c.key} className="relative grid gap-1.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
                <div className="flex items-baseline justify-between gap-4">
                  <NextLink href={`${to("/tusul")}?${CATEGORY_PARAM}=${c.key}`} className={cx(CARD_LINK, "font-semibold after:rounded-none")}>
                    {c.label}
                  </NextLink>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-semibold">{c.count}</span> <span className="text-small text-fg-muted">төсөл</span>
                  </span>
                </div>
                <Bar share={(c.count / items.length) * 100} index={i} />
                {totals.length === 1 ? (
                  <span className="text-small text-fg-muted">
                    {AMOUNT_SCOPE.TOTAL_COST}: <Amount value={c.amountMnt} size="sm" compact />
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="largest-projects" className="grid gap-4">
          <SectionHead id="largest-projects" title="Өндөр өртөгтэй төслүүд">
            {AMOUNT_SCOPE.TOTAL_COST}, хүчин төгөлдөр дүнгээр.
          </SectionHead>
          <RankList rows={largestProjects} empty="Дүн нь тодорхой төсөл алга." />
          <MoreLink href={to("/tusul")}>Бүх {projects.length} төслийг үзэх</MoreLink>
        </section>

        <section aria-labelledby="largest-suppliers" className="grid gap-4">
          <SectionHead id="largest-suppliers" title="Нийлүүлэгчдээр">
            Бүртгэгдсэн гэрээний нийт дүнгээр.
          </SectionHead>
          <RankList rows={largestSuppliers} empty="Гэрээ бүртгэгдээгүй." />
          <MoreLink href={to("/niiluulegch")}>Бүх нийлүүлэгчийг үзэх</MoreLink>
        </section>
      </div>
    </div>
  );
}

/** A count inside the headline sentence. */
function Figure({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-fg tabular-nums">{children}</span>;
}

function byAmount(a: Ranked, b: Ranked) {
  return a.amountMnt === b.amountMnt ? 0 : a.amountMnt > b.amountMnt ? -1 : 1;
}

function SectionHead({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <h2 id={id} className="m-0 text-h2">
        {title}
      </h2>
      <p className="m-0 max-w-prose text-small text-fg-muted">{children}</p>
    </div>
  );
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="m-0">
      <Link href={href} block>
        {children}
        <ArrowRight aria-hidden="true" size={16} className="ml-1" />
      </Link>
    </p>
  );
}

/** A share of the whole as a bar. Decoration: the number beside it carries the meaning. */
function Bar({ share, index = 0 }: { share: number; index?: number }) {
  return (
    <span aria-hidden="true" className="block h-2 overflow-hidden rounded-[2px] bg-surface-muted">
      <span
        className="td-grow block h-full rounded-[2px] bg-brand"
        style={{ width: `${share}%`, "--i": index } as CSSProperties}
      />
    </span>
  );
}

/** A ranked list: each row's bar is its amount as a share of the largest one. */
function RankList({ rows, empty }: { rows: Ranked[]; empty: string }) {
  const max = rows[0]?.amountMnt ?? 0n;
  if (rows.length === 0) return <p className={card("m-0 text-small text-fg-muted")}>{empty}</p>;
  return (
    <ol className={card("m-0 grid list-none gap-4")}>
      {rows.map((row, i) => (
        <li key={row.href} className="relative grid gap-1.5 border-t border-line pt-4 first:border-t-0 first:pt-0">
          <div className="flex items-baseline justify-between gap-4">
            <NextLink
              href={row.href}
              className={cx(CARD_LINK, "line-clamp-2 min-w-0 break-words font-semibold after:rounded-none")}
            >
              {row.name}
            </NextLink>
            <span className="shrink-0 text-right">
              <Amount value={row.amountMnt} compact />
            </span>
          </div>
          <Bar share={max === 0n ? 0 : Number((row.amountMnt * 1000n) / max) / 10} index={i} />
          <span className="text-small text-fg-muted">{row.meta}</span>
        </li>
      ))}
    </ol>
  );
}

function Stat({ label, value, note = [], className, onInk = false }: {
  label: string;
  value: ReactNode;
  note?: (string | null)[];
  className?: string;
  /** On the dark panel: the muted text is the light colour at 70%. */
  onInk?: boolean;
}) {
  const muted = onInk ? "text-on-ink-muted" : "text-fg-muted";
  const notes = note.filter((n): n is string => n !== null);
  return (
    <div className={cx("grid content-start gap-1", className)}>
      <dt className={cx("text-small", muted)}>{label}</dt>
      <dd className="m-0">{value}</dd>
      {notes.length > 0 ? <dd className={cx("m-0 text-meta", muted)}>{notes.join(" · ")}</dd> : null}
    </div>
  );
}
