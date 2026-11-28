/**
 * The project list rows, built once for the home page and the project index
 * from the same query. Pure: takes the rows, returns what the pages show.
 */
import type { KhorooOption, ProjectListItem } from "@/components/project-list";
import type { SignalCategory } from "@/generated/prisma/enums";
import { resolveBudgets } from "@/lib/budget/effective";
import { getUnit, unitLabel } from "@/lib/districts";
import { khoroosFromName } from "@/lib/khoroo";
import { soumLabel, soumsFromName } from "@/lib/soum";
import { categoryFromName } from "@/lib/project-category";
import { AMOUNT_SCOPE, BUDGET_LEVEL, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { SIGNAL_CATEGORIES } from "@/lib/states";
import type { getProjectList } from "./queries";

type ProjectRows = Awaited<ReturnType<typeof getProjectList>>;

export function projectListItems(projects: ProjectRows) {
  const resolved = projects.map((p) => ({ project: p, budgets: resolveBudgets(p.budgetLines) }));

  const items: ProjectListItem[] = resolved.map(({ project: p, budgets }) => {
    const totalCost = budgets.filter((b) => b.scope === "TOTAL_COST");
    const headline = totalCost[0];
    const district = getUnit(p.districtCode);
    const fired = new Set<SignalCategory>(p.signals.map((s) => s.category));
    return {
      slug: p.slug,
      id: p.id,
      name: p.name,
      fiscalYear: p.fiscalYear,
      // Read from the name: the sheet has no category for a project.
      category: categoryFromName(p.name),
      district: { code: p.districtCode, name: district?.name ?? p.districtCode, label: district ? unitLabel(district) : p.districtCode, aimag: district?.kind === "aimag" },
      // The recorded admin unit when there is one; until the sheet has khoroo
      // codes, the khoroo numbers written in the project's name, or for an
      // aimag's project the soums named in it.
      khoroos:
        p.adminUnitCode !== null
          ? [{ code: p.adminUnitCode, name: p.adminUnit?.name ?? p.adminUnitCode }]
          : district?.kind === "aimag"
            ? soumsFromName(p.name).map((soum) => ({ code: `name:${soum}`, name: soumLabel(soum) }))
            : khoroosFromName(p.name, district?.khorooCount).map((n) => ({ code: `name:${n}`, name: `${n}-р хороо` })),
      khorooFromName: p.adminUnitCode === null,
      // The import guarantees FOUND exactly when non-rejected rows exist.
      steps: [p.budgetLines.length > 0 ? "FOUND" : null, p.tenderSearchStatus, p.contractSearchStatus, p.progressSearchStatus],
      categories: SIGNAL_CATEGORIES.filter((c) => fired.has(c)),
      rules: p.signals.map((s) => s.ruleId),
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
  for (const item of items) for (const k of item.khoroos) khoroos.set(k.code, k);
  // By name, numbers in numeric order; projects without a khoroo last.
  const khorooOptions = [...khoroos.values()].sort((a, b) => a.name.localeCompare(b.name, "mn", { numeric: true }));
  if (items.some((item) => item.khoroos.length === 0)) khorooOptions.push({ code: "", name: UNKNOWN_ADMIN_UNIT });

  return { resolved, items, khorooOptions };
}
