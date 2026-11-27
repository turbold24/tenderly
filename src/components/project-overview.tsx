/**
 * The top of a project page: four figures at a glance, the amounts of the
 * money trail drawn against each other, the share of the total cost budgeted
 * for the year, and the dated events in order. Every figure is one the data
 * states; a missing one is said in words, never drawn as zero.
 */
import { Check, Clock } from "lucide-react";
import type { ReactNode } from "react";
import type { AmountScope } from "@/generated/prisma/enums";
import { resolveBudgets } from "@/lib/budget/effective";
import type { ProjectPageData } from "@/lib/data/queries";
import { cx } from "@/lib/cx";
import { formatDate, formatPercent } from "@/lib/format";
import { fundingAmounts } from "@/lib/funding";
import { AMOUNT_SCOPE, BUDGET_KIND } from "@/lib/labels";
import { STATES } from "@/lib/states";
import { NO_INFO } from "@/lib/steps";
import { Amount } from "./amount";
import { card } from "./card";
import { CompactTrail, type TrailStep } from "./money-trail-stepper";

/** One amount of the trail, or why there is no single amount to show. */
type Figure = { amount: bigint | null; note?: string };

/**
 * The four amounts the page compares. Each is given only when the data has
 * exactly one: budgets of several levels and several contracts are never
 * added together here; the step cards list them.
 */
function projectFigures(project: ProjectPageData) {
  const budgets = resolveBudgets(project.budgetLines);
  const budget = (scope: AmountScope): Figure => {
    const rows = budgets.filter((r) => r.scope === scope);
    if (rows.length > 1) return { amount: null, note: `${rows.length} түвшний төсөв, доор тус бүрээр` };
    return { amount: rows[0]?.selected?.amountMnt ?? null };
  };
  const contracts = project.contracts;
  const latest = project.progressReports[0];
  const funding = latest ? fundingAmounts(latest) : null;
  return {
    totalCost: budget("TOTAL_COST"),
    yearAllocation: budget("YEAR_ALLOCATION"),
    contract:
      contracts.length > 1
        ? { amount: null, note: `${contracts.length} гэрээ, доор тус бүрээр` }
        : ({ amount: contracts[0]?.amountMnt ?? null } as Figure),
    paid: { amount: funding?.paidMnt ?? null } as Figure,
    paidAt: funding && latest ? formatDate(latest.reportDate) : null,
  };
}

function FigureValue({ figure, compact = false, size }: { figure: Figure; compact?: boolean; size?: "lg" | "md" }) {
  if (figure.amount === null && figure.note) return <span className="text-small font-medium text-fg-muted">{figure.note}</span>;
  return <Amount value={figure.amount} compact={compact} size={size} />;
}

// --------------------------------------------------------------------- tiles

const TILE = "box-border grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1 rounded-xl border px-4 py-3 shadow-card sm:px-5 sm:py-4";

function Tile({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx(TILE, className ?? "border-line bg-surface")}>
      <dt className="text-caption font-normal text-fg-muted">{label}</dt>
      {children}
    </div>
  );
}

export function ProjectKpis({ project, steps }: { project: ProjectPageData; steps: TrailStep[] }) {
  const figures = projectFigures(project);
  const found = steps.filter((s) => s.state === "FOUND").length;
  const firedSignals = project.signals.filter((s) => s.status === "FIRED");
  const fired = firedSignals.length;
  // The same tint as the signals panel below: something to look at, or a gap in the data.
  const tone = firedSignals.some((s) => s.category === "ATTENTION")
    ? { tile: "border-attention-border bg-attention-bg", text: "text-attention-text" }
    : { tile: "border-dashed border-data-gap-border bg-data-gap-bg", text: "text-data-gap-text" };
  const unknown = project.signals.filter((s) => s.status === "NOT_COMPUTABLE").length;
  const contractStep = steps[2]?.state ?? null;
  return (
    <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label={AMOUNT_SCOPE.TOTAL_COST}>
        <dd className="m-0">
          <FigureValue figure={figures.totalCost} compact size="lg" />
        </dd>
      </Tile>
      <Tile label="Гэрээний дүн">
        <dd className="m-0">
          {project.contracts.length === 0 ? (
            <span className="text-small font-medium text-fg-muted">
              {contractStep === null ? NO_INFO.label : STATES[contractStep].label}
            </span>
          ) : (
            <FigureValue figure={figures.contract} compact size="lg" />
          )}
        </dd>
      </Tile>
      <Tile label="Мөнгөний мөр">
        <dd className="m-0 text-amount-lg tabular-nums">
          {found} / {steps.length}
        </dd>
        <dd className="m-0 text-caption font-normal text-fg-muted">шатны баримт олдсон</dd>
        <dd className="m-0 pt-1">
          <CompactTrail steps={steps} />
        </dd>
      </Tile>
      <Tile
        label="Дохио"
        className={fired > 0 ? tone.tile : "border-line bg-surface"}
      >
        <dd className={cx("m-0 text-amount-lg tabular-nums", fired > 0 && tone.text)}>
          {fired > 0 ? (
            <a href="#signals" className="rounded-[2px] text-inherit underline decoration-1 underline-offset-[3px] hover:decoration-2">
              {fired} илэрсэн
            </a>
          ) : (
            <span className="text-small font-medium text-fg-muted">Илэрсэн дохио алга</span>
          )}
        </dd>
        {unknown > 0 ? (
          <dd className="m-0 text-caption font-normal text-fg-muted">
            {unknown} нь {STATES.NOT_COMPUTABLE.label.toLocaleLowerCase("mn")}
          </dd>
        ) : null}
      </Tile>
    </dl>
  );
}

// ---------------------------------------------------------------- money flow

function Panel({ id, title, sub, className, children }: {
  id: string;
  title: string;
  sub: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={cx(card(), "grid content-start gap-5", className)}>
      <div className="grid gap-0.5">
        <h2 id={id} className="m-0 text-h3">
          {title}
        </h2>
        <p className="m-0 text-small text-fg-muted">{sub}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * The trail's amounts as bars on one scale (the largest of them), and beside
 * them the year's share of the total cost when both are known.
 */
export function MoneyFlow({ project }: { project: ProjectPageData }) {
  const figures = projectFigures(project);
  const rows: { label: string; figure: Figure }[] = [
    { label: AMOUNT_SCOPE.TOTAL_COST, figure: figures.totalCost },
    { label: AMOUNT_SCOPE.YEAR_ALLOCATION, figure: figures.yearAllocation },
    { label: "Гэрээний дүн", figure: figures.contract },
    { label: figures.paidAt ? `Төлсөн (${figures.paidAt}-ны тайлан)` : "Төлсөн", figure: figures.paid },
  ];
  const known = rows.flatMap((r) => (r.figure.amount === null ? [] : [Number(r.figure.amount)]));
  if (known.length === 0) return null;
  const max = Math.max(...known);

  const total = figures.totalCost.amount;
  const year = figures.yearAllocation.amount;
  const share = total !== null && year !== null && total > 0n && year <= total ? (Number(year) / Number(total)) * 100 : null;

  return (
    <div className={cx("grid gap-4", share !== null && "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]")}>
      <Panel id="money-flow" title="Мөнгөний урсгал" sub="Шат бүрийн дүнг нэг хэмжээсээр зэрэгцүүлэв.">
        <ul className="m-0 grid list-none gap-4 p-0">
          {rows.map(({ label, figure }) => (
            <li key={label} className="grid gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-small text-fg-muted">{label}</span>
                <FigureValue figure={figure} />
              </div>
              <span
                aria-hidden="true"
                className={cx(
                  "box-border block h-3 overflow-hidden rounded-[2px] border border-line-strong bg-surface-muted",
                  figure.amount === null && "border-dashed",
                )}
              >
                {figure.amount !== null && max > 0 ? (
                  <span className="block h-full bg-brand" style={{ width: `${(Number(figure.amount) / max) * 100}%` }} />
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 text-meta text-fg-muted">Мөнгөн гүйлгээг харуулна, ажлын явцыг биш.</p>
      </Panel>

      {share !== null && total !== null && year !== null ? (
        <Panel
          id="year-share"
          title={`${project.fiscalYear} оны санхүүжилт`}
          sub={`Нийт төсөвт өртгөөс ${project.fiscalYear} онд төсөвлөсөн хэсэг.`}
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <svg viewBox="0 0 36 36" aria-hidden="true" className="size-28 flex-none -rotate-90">
              <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="4" className="stroke-surface-muted" />
              <circle
                cx="18"
                cy="18"
                r="15.9"
                fill="none"
                strokeWidth="4"
                pathLength="100"
                strokeDasharray={`${share} 100`}
                className="stroke-brand"
              />
            </svg>
            <div className="grid gap-1">
              <p className="m-0 text-amount-xl text-link tabular-nums">{formatPercent(Math.round(share * 10) / 10)}</p>
              <p className="m-0">
                <Amount value={year} />
              </p>
              {total > year ? (
                <p className="m-0 text-small text-fg-muted">
                  Үлдэх <Amount value={total - year} size="sm" /> нь бусад онд.
                </p>
              ) : null}
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

// --------------------------------------------------------------------- dates

type DatedEvent = { date: Date; label: string };

/** Every dated event the rows give, oldest first; the same event on the same day once. */
function projectEvents(project: ProjectPageData): DatedEvent[] {
  const events: (DatedEvent | { date: null; label: string })[] = [
    ...project.budgetLines.map((l) => ({ date: l.decidedAt, label: `Төсөв: ${BUDGET_KIND[l.kind].toLocaleLowerCase("mn")}` })),
    ...project.tenders.flatMap((t) => [
      { date: t.publishedAt, label: "Тендер зарласан" },
      { date: t.openedAt, label: "Тендер нээсэн" },
    ]),
    ...project.contracts.flatMap((c) => [
      { date: c.signedAt, label: "Гэрээ байгуулсан" },
      { date: c.startDate, label: "Гэрээ эхлэх" },
      c.extendedEndDate && c.amendmentSourceDocument
        ? { date: c.extendedEndDate, label: "Гэрээ дуусах (сунгасан)" }
        : { date: c.endDate, label: "Гэрээ дуусах" },
      c.handoverSourceDocument ? { date: c.handedOverAt, label: "Хүлээлгэн өгсөн" } : { date: null, label: "" },
    ]),
    ...project.progressReports.slice(0, 1).map((r) => ({ date: r.reportDate, label: "Санхүүжилтийн тайлан" })),
  ];
  const seen = new Set<string>();
  return events
    .filter((e): e is DatedEvent => e.date !== null)
    .filter((e) => {
      const key = `${formatDate(e.date)} ${e.label}`;
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The dated events as one line: a list down the page on phones, across it from 1024px. */
export function ProjectDates({ project }: { project: ProjectPageData }) {
  const events = projectEvents(project);
  if (events.length < 2) return null;
  const now = Date.now();
  return (
    <Panel id="dates" title="Цаг хугацааны шугам" sub="Баримтад бичигдсэн огноонууд, эхнээс нь, хоорондох хугацаатай нь.">
      <ol className="relative m-0 grid list-none gap-4 p-0 lg:flex lg:gap-2">
        <span aria-hidden="true" className="absolute top-3.5 right-0 left-0 hidden h-0.5 bg-line lg:block" />
        <span aria-hidden="true" className="absolute top-0 bottom-0 left-3.5 w-0.5 -translate-x-1/2 bg-line lg:hidden" />
        {events.map((e, i) => {
          const past = e.date.getTime() <= now;
          const date = formatDate(e.date)!;
          // Calendar days since the event before it; nothing between two events of one day.
          const days = i === 0 ? 0 : Math.round((e.date.getTime() - events[i - 1]!.date.getTime()) / 86_400_000);
          return (
            <li key={`${date} ${e.label}`} className="relative flex min-w-0 gap-3 lg:flex-1 lg:flex-col lg:items-center lg:text-center">
              {/* From 1024px the interval sits on the line, halfway between the two dots. */}
              {days > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-3.5 left-0 hidden -translate-x-1/2 -translate-y-1/2 rounded-full border border-line bg-surface px-1.5 text-meta whitespace-nowrap text-fg-muted tabular-nums lg:block"
                >
                  {days} хоног
                </span>
              ) : null}
              <span
                className={cx(
                  "relative grid size-7 flex-none place-items-center rounded-full",
                  past ? "bg-brand text-on-brand" : "border-2 border-dashed border-line-strong bg-surface text-fg-muted",
                )}
              >
                {past ? <Check aria-hidden="true" size={14} /> : <Clock aria-hidden="true" size={14} />}
              </span>
              <span className="grid gap-0.5">
                <time dateTime={date} className="text-amount-sm tabular-nums">
                  {date}
                </time>
                <span className="text-small text-fg-muted">
                  {e.label}
                  {past ? null : <span className="sr-only"> (ирээдүйн огноо)</span>}
                </span>
                {days > 0 ? <span className="text-meta text-fg-muted tabular-nums lg:sr-only">Өмнөх огнооноос {days} хоногийн дараа</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
