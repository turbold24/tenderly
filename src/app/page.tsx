import { Amount } from "@/components/amount";
import { type KhorooOption, ProjectList, type ProjectListItem } from "@/components/project-list";
import { buttonLinkClass } from "@/components/button";
import { CARD } from "@/components/card";
import { Link } from "@/components/link";
import { TrailCoverage } from "@/components/trail-coverage";
import type { SignalCategory } from "@/generated/prisma/enums";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { getProjectList } from "@/lib/data/queries";
import { AMOUNT_SCOPE, BUDGET_LEVEL, DISCLAIMER, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { cx } from "@/lib/cx";
import { ArrowDown } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties, ReactNode } from "react";

export default async function HomePage() {
  const projects = await getProjectList();
  const resolved = projects.map((p) => ({ project: p, budgets: resolveBudgets(p.budgetLines) }));

  const totals = budgetTotals(resolved.map((r) => r.budgets), "TOTAL_COST");
  const withoutTotalCost = resolved.filter((r) => !r.budgets.some((b) => b.scope === "TOTAL_COST")).length;
  const withAttention = projects.filter((p) => p.signals.some((s) => s.category === "ATTENTION")).length;

  const items: ProjectListItem[] = resolved.map(({ project: p, budgets }) => {
    const totalCost = budgets.filter((b) => b.scope === "TOTAL_COST");
    const headline = totalCost[0];
    const fired = new Set<SignalCategory>(p.signals.map((s) => s.category));
    return {
      slug: p.slug,
      id: p.id,
      name: p.name,
      fiscalYear: p.fiscalYear,
      khorooCode: p.adminUnitCode ?? "",
      khorooName: p.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT,
      // The import guarantees FOUND exactly when non-rejected rows exist.
      steps: [p.budgetLines.length > 0 ? "FOUND" : null, p.tenderSearchStatus, p.contractSearchStatus, p.progressSearchStatus],
      categories: SIGNAL_CATEGORIES.filter((c) => fired.has(c)),
      headline: {
        label:
          headline && totalCost.length > 1
            ? `${AMOUNT_SCOPE.TOTAL_COST} · ${BUDGET_LEVEL[headline.level]}`
            : AMOUNT_SCOPE.TOTAL_COST,
        amountMnt: headline?.selected ? headline.selected.amountMnt.toString() : null,
      },
    };
  });

  const khoroos = new Map<string, KhorooOption>();
  for (const item of items) khoroos.set(item.khorooCode, { code: item.khorooCode, name: item.khorooName });
  // Named khoroos first, by name; projects without one last.
  const khorooOptions = [...khoroos.values()].sort((a, b) =>
    a.code === "" ? 1 : b.code === "" ? -1 : a.name.localeCompare(b.name, "mn"),
  );

  return (
    <div className="grid gap-10 sm:gap-12">
      <div className="td-rise grid gap-4 sm:gap-5 sm:pt-4">
        <h1 className="m-0 text-h1 sm:text-display">Баянзүрх дүүргийн төсвийн мөр</h1>
        <p className="m-0 max-w-[60ch] text-fg-muted sm:text-[18px] sm:leading-7">
          Дүүргийн төсвөөр санхүүжих төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл эх сурвалжтай нь
          мөрдөж, шалгах шаардлагатай зүйлсийг дохиогоор тэмдэглэнэ.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href="#projects" className={buttonLinkClass("primary")}>
            Төслүүдийг үзэх
            <ArrowDown aria-hidden="true" size={20} />
          </a>
          <NextLink href="/argachlal" className={buttonLinkClass("secondary")}>
            Аргачлал
          </NextLink>
        </div>
      </div>

      <section aria-labelledby="totals" className="td-rise grid gap-3" style={{ "--i": 1 } as CSSProperties}>
        <h2 id="totals" className="sr-only">
          Нийт дүн
        </h2>
        <div className="grid overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <dl className="m-0 grid content-center gap-6 p-4 sm:p-8">
            {totals.map((t) => (
              <Stat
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
          <dl className="m-0 grid border-t border-line sm:border-t-0 sm:border-l">
            <Stat
              className="p-4 sm:p-6"
              label="Төсөл"
              value={<span className="text-amount-lg tabular-nums">{projects.length}</span>}
            />
            <Stat
              className="border-t border-line p-4 sm:p-6"
              label={`${STATES.ATTENTION.label} дохиотой төсөл`}
              value={<span className="text-amount-lg tabular-nums">{withAttention}</span>}
              note={[DISCLAIMER]}
            />
          </dl>
        </div>
        {withoutTotalCost > 0 ? (
          <p className="m-0 text-small text-fg-muted">{withoutTotalCost} төсөлд нийт төсөвт өртгийн мөр алга.</p>
        ) : null}
        {totals.length > 1 ? <p className="m-0 text-small text-fg-muted">Өөр өөр түвшний төсвийг хооронд нь нэмээгүй.</p> : null}
      </section>

      <section aria-labelledby="trail" className="td-rise grid gap-4" style={{ "--i": 2 } as CSSProperties}>
        <div className="grid gap-1">
          <h2 id="trail" className="m-0 text-h2">
            Алхам бүрийн бүрдэл
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Мөнгөний мөрийн дөрвөн алхам тус бүрд хэдэн төслийн мэдээлэл олдсоныг харуулна. Дэлгэрэнгүйг{" "}
            <Link href="/burdel">Өгөгдлийн бүрдэл</Link> хуудаснаас үзнэ үү.
          </p>
        </div>
        <div className={CARD}>
          <TrailCoverage steps={items.map((item) => item.steps)} />
        </div>
      </section>

      <ProjectList items={items} khoroos={khorooOptions} />
    </div>
  );
}

function Stat({ label, value, note = [], className }: {
  label: string;
  value: ReactNode;
  note?: (string | null)[];
  className?: string;
}) {
  const notes = note.filter((n): n is string => n !== null);
  return (
    <div className={cx("grid content-start gap-1", className)}>
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="m-0">{value}</dd>
      {notes.length > 0 ? <dd className="m-0 text-[13px] leading-[18px] text-fg-muted">{notes.join(" · ")}</dd> : null}
    </div>
  );
}
