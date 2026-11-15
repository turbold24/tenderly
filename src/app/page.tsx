import { type KhorooOption, ProjectList, type ProjectListItem } from "@/components/project-list";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { getProjectList } from "@/lib/data/queries";
import { formatMnt } from "@/lib/format";
import { AMOUNT_SCOPE, BUDGET_LEVEL, DISCLAIMER, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";

export default async function HomePage() {
  const projects = await getProjectList();
  const resolved = projects.map((p) => ({ project: p, budgets: resolveBudgets(p.budgetLines) }));

  const totals = budgetTotals(resolved.map((r) => r.budgets), "TOTAL_COST");
  const withoutTotalCost = resolved.filter((r) => !r.budgets.some((b) => b.scope === "TOTAL_COST")).length;
  const withAttention = projects.filter((p) => p.signals.some((s) => s.category === "ATTENTION")).length;

  const items: ProjectListItem[] = resolved.map(({ project: p, budgets }) => ({
    slug: p.slug,
    id: p.id,
    name: p.name,
    fiscalYear: p.fiscalYear,
    khorooCode: p.adminUnitCode ?? "",
    khorooName: p.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT,
    budgets: budgets
      .filter((b) => b.scope === "TOTAL_COST")
      .map((b) => ({
        label: `${AMOUNT_SCOPE.TOTAL_COST} (${BUDGET_LEVEL[b.level]})`,
        amount: b.selected ? formatMnt(b.selected.amountMnt) : "Тодорхойгүй",
        unverified: b.selected?.verificationStatus === "UNVERIFIED",
      })),
    attentionCount: p.signals.filter((s) => s.category === "ATTENTION").length,
    dataGapCount: p.signals.filter((s) => s.category === "DATA_GAP").length,
  }));

  const khoroos = new Map<string, KhorooOption>();
  for (const item of items) {
    const option = khoroos.get(item.khorooCode) ?? { code: item.khorooCode, name: item.khorooName, count: 0 };
    option.count += 1;
    khoroos.set(item.khorooCode, option);
  }
  // Named khoroos first, by name; projects without one last.
  const khorooOptions = [...khoroos.values()].sort((a, b) =>
    a.code === "" ? 1 : b.code === "" ? -1 : a.name.localeCompare(b.name, "mn"),
  );

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold leading-tight tracking-tight">Баянзүрх дүүргийн төсвийн мөр</h1>
        <p className="text-stone-700">
          Дүүргийн төсвөөр санхүүжих төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт хүртэл эх сурвалжтай нь
          мөрдөж, шалгах шаардлагатай зүйлсийг дохиогоор тэмдэглэнэ.
        </p>
      </div>

      <section aria-labelledby="totals" className="space-y-3">
        <h2 id="totals" className="sr-only">Нийт дүн</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Төсөл" value={String(projects.length)} />
          {totals.map((t) => (
            <Stat
              key={t.level}
              label={`${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}`}
              value={formatMnt(t.totalMnt)}
              note={[
                `${t.projectCount} төслийн хүчин төгөлдөр дүнгийн нийлбэр`,
                t.unresolvedCount > 0 ? `дүн нь тодорхойгүй ${t.unresolvedCount} төсөл ороогүй` : null,
                t.includesUnverified ? "баталгаажаагүй мөр орсон" : null,
              ]}
            />
          ))}
          <Stat
            label="Анхаарал шаардсан дохиотой төсөл"
            value={String(withAttention)}
            note={[DISCLAIMER]}
          />
        </dl>
        {withoutTotalCost > 0 ? (
          <p className="text-xs text-stone-600">{withoutTotalCost} төсөлд нийт төсөвт өртгийн мөр алга.</p>
        ) : null}
        {totals.length > 1 ? (
          <p className="text-xs text-stone-600">Өөр өөр түвшний төсвийг хооронд нь нэмээгүй.</p>
        ) : null}
      </section>

      <ProjectList items={items} khoroos={khorooOptions} />
    </div>
  );
}

function Stat({ label, value, note = [] }: { label: string; value: string; note?: (string | null)[] }) {
  const notes = note.filter((n): n is string => n !== null);
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-3">
      <dt className="text-sm text-stone-600">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums text-stone-900">{value}</dd>
      {notes.length > 0 ? <dd className="mt-1 text-xs text-stone-600">{notes.join(" · ")}</dd> : null}
    </div>
  );
}
