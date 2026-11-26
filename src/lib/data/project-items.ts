/**
 * The project list rows, built once for the home page and the project index
 * from the same query. Pure: takes the rows, returns what the pages show.
 */
import type { KhorooOption, ProjectListItem } from "@/components/project-list";
import type { SignalCategory } from "@/generated/prisma/enums";
import { resolveBudgets } from "@/lib/budget/effective";
import { AMOUNT_SCOPE, BUDGET_LEVEL, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { SIGNAL_CATEGORIES } from "@/lib/states";
import type { getProjectList } from "./queries";

type ProjectRows = Awaited<ReturnType<typeof getProjectList>>;

export function projectListItems(projects: ProjectRows) {
  const resolved = projects.map((p) => ({ project: p, budgets: resolveBudgets(p.budgetLines) }));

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

  return { resolved, items, khorooOptions };
}
