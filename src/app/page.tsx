import { Amount } from "@/components/amount";
import { type KhorooOption, ProjectList, type ProjectListItem } from "@/components/project-list";
import { CARD } from "@/components/card";
import type { SignalCategory } from "@/generated/prisma/enums";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { getProjectList } from "@/lib/data/queries";
import { AMOUNT_SCOPE, BUDGET_LEVEL, DISCLAIMER, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import type { ReactNode } from "react";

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
    <div className="grid gap-8">
      <div className="grid gap-2">
        <h1 className="m-0 text-h1">Баянзүрх дүүргийн төсвийн мөр</h1>
        <p className="m-0 max-w-[65ch]">
          Дүүргийн төсвөөр санхүүжих төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл эх сурвалжтай нь
          мөрдөж, шалгах шаардлагатай зүйлсийг дохиогоор тэмдэглэнэ.
        </p>
      </div>

      <section aria-labelledby="totals" className="grid gap-3">
        <h2 id="totals" className="sr-only">
          Нийт дүн
        </h2>
        <dl className="m-0 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Төсөл" value={<span className="text-amount-lg tabular-nums">{projects.length}</span>} />
          {totals.map((t) => (
            <Stat
              key={t.level}
              label={`${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}`}
              value={<Amount value={t.totalMnt} size="lg" />}
              note={[
                `${t.projectCount} төслийн хүчин төгөлдөр дүнгийн нийлбэр`,
                t.unresolvedCount > 0 ? `дүн нь тодорхойгүй ${t.unresolvedCount} төсөл ороогүй` : null,
                t.includesUnverified ? "баталгаажаагүй мөр орсон" : null,
              ]}
            />
          ))}
          <Stat
            label={`${STATES.ATTENTION.label} дохиотой төсөл`}
            value={<span className="text-amount-lg tabular-nums">{withAttention}</span>}
            note={[DISCLAIMER]}
          />
        </dl>
        {withoutTotalCost > 0 ? (
          <p className="m-0 text-small text-fg-muted">{withoutTotalCost} төсөлд нийт төсөвт өртгийн мөр алга.</p>
        ) : null}
        {totals.length > 1 ? <p className="m-0 text-small text-fg-muted">Өөр өөр түвшний төсвийг хооронд нь нэмээгүй.</p> : null}
      </section>

      <ProjectList items={items} khoroos={khorooOptions} />
    </div>
  );
}

function Stat({ label, value, note = [] }: { label: string; value: ReactNode; note?: (string | null)[] }) {
  const notes = note.filter((n): n is string => n !== null);
  return (
    <div className={`${CARD} grid content-start gap-1 sm:p-4`}>
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="m-0">{value}</dd>
      {notes.length > 0 ? <dd className="m-0 text-[13px] leading-[18px] text-fg-muted">{notes.join(" · ")}</dd> : null}
    </div>
  );
}
