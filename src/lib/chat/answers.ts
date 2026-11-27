/**
 * What each assistant tool hands the model, built from the same rows and the
 * same helpers the pages use. Pure: no database access here, so the filters
 * and totals can be tested on plain rows.
 *
 * Every count, sum and ranking is made here; the model only words the result.
 * Amounts are handed over already formatted ("298,000,000 ₮"), so the model
 * never groups digits itself. Each answer also lists the pages and documents
 * it was built from (`sources`); the panel shows those, not links the model
 * writes.
 */
import { budgetTotals } from "@/lib/budget/effective";
import { type CoverageGroup, computeCoverage } from "@/lib/data/coverage";
import type { ProjectExport } from "@/lib/data/export";
import { projectListItems } from "@/lib/data/project-items";
import type { CoverageRows, getProjectList } from "@/lib/data/queries";
import type { Supplier } from "@/lib/data/suppliers";
import { DISTRICTS, type District, districtPath, scopeLabel, scopePath } from "@/lib/districts";
import { formatIsoDate } from "@/lib/dates";
import { formatMnt, formatMntText } from "@/lib/format";
import { BUDGET_LEVEL } from "@/lib/labels";
import { CITY_PATH } from "@/lib/provinces";
import { type SearchEntry, searchEntries } from "@/lib/search";
import { describeSignal, RULE_TITLES } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { STEPS, type StepKey } from "@/lib/steps";
import type { ChatSource } from "./protocol";

export type Answer = { data: Record<string, unknown>; sources: ChatSource[] };

type ProjectRows = Awaited<ReturnType<typeof getProjectList>>;

/** Rows handed to the model from one list; the full count is always given beside them. */
export const MAX_ROWS = 20;
const DEFAULT_ROWS = 10;
/** Project or supplier pages linked under an answer that lists several. */
const LINKED_ROWS = 5;
const LINKED_DOCUMENTS = 4;

const date = (d: Date | null | undefined) => (d ? formatIsoDate(d) : null);
const mnt = (amount: bigint | null | undefined) => (amount === null || amount === undefined ? null : formatMnt(amount));
const mntText = (amount: string | null) => (amount === null ? null : formatMntText(amount));
/** 0 is a real choice: a count or a total needs no rows, and then no row is linked under the answer. */
const clamp = (limit: number | undefined) => Math.min(Math.max(limit ?? DEFAULT_ROWS, 0), MAX_ROWS);
const fold = (text: string) => text.toLocaleLowerCase("mn").replace(/\s+/g, " ").trim();

// ------------------------------------------------------------------ search

export function searchAnswer(entries: readonly SearchEntry[], query: string): Answer {
  const found = searchEntries(entries, query);
  const row = (e: SearchEntry) => ({ name: e.label, detail: e.detail, slug: e.href.split("/")[2]?.split("#")[0] ?? null });
  return {
    data: {
      query,
      projects: found.project.map(row),
      suppliers: found.supplier.map(row),
      tenders: found.tender.map((e) => ({ tenderCode: e.label, projectName: e.detail, projectSlug: row(e).slug })),
    },
    sources: [...found.project, ...found.supplier].slice(0, LINKED_ROWS).map(
      (e): ChatSource => ({ kind: e.kind === "supplier" ? "supplier" : "project", label: e.label, href: e.href }),
    ),
  };
}

// ---------------------------------------------------------------- projects

/** NO_DATA: anything but FOUND, so "searched, not found", "not searched" and nothing recorded together. */
export type StepStateFilter = "FOUND" | "SEARCHED_NOT_FOUND" | "NOT_SEARCHED" | "NO_DATA";

export type ProjectsArgs = {
  steps?: { step: StepKey; state: StepStateFilter }[];
  signalCategory?: "ATTENTION" | "DATA_GAP" | "NONE";
  /** Only projects where this rule fired. */
  ruleId?: string;
  minAmountMnt?: number;
  maxAmountMnt?: number;
  nameContains?: string;
  sort?: "id" | "amount-desc" | "amount-asc";
  limit?: number;
};

/** `rows` are already those of the scope (getProjectList(districtCode)). */
export function projectsAnswer(rows: ProjectRows, args: ProjectsArgs, district?: District): Answer {
  const { items, resolved } = projectListItems(rows);
  const stepIndex = (key: StepKey) => STEPS.findIndex((s) => s.key === key);
  const amountOf = (i: number) => {
    const text = items[i]!.headline.amountMnt;
    return text === null ? null : BigInt(text);
  };
  const filtersAmount = args.minAmountMnt !== undefined || args.maxAmountMnt !== undefined;
  const wanted = args.nameContains ? fold(args.nameContains) : null;

  let unknownAmountLeftOut = 0;
  const matching = items
    .map((_, i) => i)
    .filter((i) => {
      const item = items[i]!;
      for (const { step, state } of args.steps ?? []) {
        const actual = item.steps[stepIndex(step)] ?? null;
        if (state === "NO_DATA" ? actual === "FOUND" : actual !== state) return false;
      }
      if (args.signalCategory === "NONE" && item.categories.length > 0) return false;
      if (args.signalCategory && args.signalCategory !== "NONE" && !item.categories.includes(args.signalCategory)) return false;
      if (args.ruleId && !rows[i]!.signals.some((s) => s.ruleId === args.ruleId)) return false;
      if (wanted && !fold(`${item.name} ${item.id}`).includes(wanted)) return false;
      if (filtersAmount) {
        const amount = amountOf(i);
        if (amount === null) {
          unknownAmountLeftOut += 1;
          return false;
        }
        if (args.minAmountMnt !== undefined && amount < BigInt(Math.trunc(args.minAmountMnt))) return false;
        if (args.maxAmountMnt !== undefined && amount > BigInt(Math.trunc(args.maxAmountMnt))) return false;
      }
      return true;
    });

  const sort = args.sort ?? "id";
  if (sort !== "id") {
    // Unknown amounts last, whichever way the known ones run.
    matching.sort((a, b) => {
      const [x, y] = [amountOf(a), amountOf(b)];
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      if (x === y) return 0;
      return (x < y ? -1 : 1) * (sort === "amount-asc" ? 1 : -1);
    });
  }

  const shown = matching.slice(0, clamp(args.limit));
  const totals = budgetTotals(matching.map((i) => resolved[i]!.budgets), "TOTAL_COST");
  const listPath = scopePath(district, "/tusul");

  return {
    data: {
      scope: scopeLabel(district),
      projectsInScope: items.length,
      matching: matching.length,
      // The amount filter cannot place a project whose total cost is not known.
      ...(filtersAmount ? { leftOutBecauseAmountUnknown: unknownAmountLeftOut } : {}),
      totalCostOfMatching: totals.map((t) => ({
        budgetLevel: BUDGET_LEVEL[t.level],
        total: formatMnt(t.totalMnt),
        projects: t.projectCount,
        projectsWithUnresolvedAmount: t.unresolvedCount,
        includesUnverified: t.includesUnverified,
      })),
      shown: shown.length,
      projects: shown.map((i) => {
        const item = items[i]!;
        const amount = amountOf(i);
        return {
          id: item.id,
          slug: item.slug,
          name: item.name,
          district: item.district.name,
          khoroo: item.khoroos.map((k) => k.name),
          totalCost: amount === null ? null : formatMnt(amount),
          totalCostLabel: item.headline.label,
          steps: Object.fromEntries(STEPS.map((s, n) => [s.key, item.steps[n] ?? "NOTHING_RECORDED"])),
          firedSignals: rows[i]!.signals.map((s) => RULE_TITLES[s.ruleId] ?? s.ruleId),
        };
      }),
    },
    sources: [
      { kind: "page", label: `Төслийн жагсаалт · ${scopeLabel(district)}`, href: listPath },
      ...shown.slice(0, LINKED_ROWS).map((i): ChatSource => ({ kind: "project", label: items[i]!.name, href: `/tusul/${items[i]!.slug}` })),
    ],
  };
}

// ----------------------------------------------------------------- project

/** One project: the JSON download (lib/data/export.ts) without the raw signal inputs. */
export function projectAnswer(exported: ProjectExport): Answer {
  const { format: _format, currency: _currency, sources, ...rest } = exported;
  const documents = sources.filter((d) => /^https?:\/\//.test(d.url));
  return {
    data: {
      ...rest,
      budgetLines: exported.budgetLines.map(({ amountMnt, ...b }) => ({ ...b, amount: mntText(amountMnt) })),
      tenders: exported.tenders.map(({ budgetAmountMnt, bids, ...t }) => ({
        ...t,
        budgetAmount: mntText(budgetAmountMnt),
        bids: bids.map(({ priceMnt, ...b }) => ({ ...b, price: mntText(priceMnt) })),
      })),
      contracts: exported.contracts.map(({ amountMnt, ...c }) => ({ ...c, amount: mntText(amountMnt) })),
      signals: exported.signals.map(({ inputs: _inputs, ...s }) => s),
      sources: sources.map((d) => ({ id: d.id, title: d.title, publisher: d.publisher, docType: d.docType, publishedAt: d.publishedAt })),
    },
    sources: [
      { kind: "project", label: exported.project.name, href: `/tusul/${exported.project.slug}` },
      ...documents.slice(0, LINKED_DOCUMENTS).map((d): ChatSource => ({ kind: "document", label: d.title, href: d.url })),
    ],
  };
}

// --------------------------------------------------------------- suppliers

/** Tenths of a percent of `whole`. */
function share(part: bigint, whole: bigint): number {
  return whole === 0n ? 0 : Number((part * 1000n) / whole) / 10;
}

function supplierSignal(s: Supplier) {
  const text = describeSignal({ ruleId: s.signal.ruleId, status: s.signal.status, inputs: s.signal.inputs as Json, reason: s.signal.reason });
  return { status: s.signal.status, title: text.title, lines: text.lines, reason: text.reason, basedOnUnverified: s.signal.basedOnUnverified };
}

export type SuppliersArgs = { nameContains?: string; onlyWithContracts?: boolean; onlyRepeatWinnerFired?: boolean; limit?: number };

/** `suppliers` are those of the scope, largest contract total first (buildSuppliers). */
export function suppliersAnswer(suppliers: Supplier[], args: SuppliersArgs, district?: District): Answer {
  const total = suppliers.reduce((sum, s) => sum + s.contractAmountMnt, 0n);
  const wanted = args.nameContains ? fold(args.nameContains) : null;
  const matching = suppliers.filter((s) => {
    if (args.onlyWithContracts && s.contracts.length === 0) return false;
    if (args.onlyRepeatWinnerFired && s.signal.status !== "FIRED") return false;
    if (wanted && !s.names.some((n) => fold(n).includes(wanted)) && !(s.identity.register ?? "").includes(wanted)) return false;
    return true;
  });
  const shown = matching.slice(0, clamp(args.limit));
  return {
    data: {
      scope: scopeLabel(district),
      suppliersInScope: suppliers.length,
      withContracts: suppliers.filter((s) => s.contracts.length > 0).length,
      recordedContractTotal: formatMnt(total),
      matching: matching.length,
      shown: shown.length,
      suppliers: shown.map((s) => ({
        slug: s.identity.slug,
        name: s.name,
        register: s.identity.register,
        groupedByNameOnly: s.identity.byName,
        registerMatchedByNameInStateRegistry: s.registerByName,
        contracts: s.contracts.length,
        projectsWithContract: s.projectCount,
        bids: s.bids.length,
        contractTotal: formatMnt(s.contractAmountMnt),
        shareOfRecordedContractsPercent: share(s.contractAmountMnt, total),
        repeatWinnerSignal: s.signal.status,
      })),
    },
    sources: [
      { kind: "page", label: `Нийлүүлэгчид · ${scopeLabel(district)}`, href: scopePath(district, "/niiluulegch") },
      ...shown.slice(0, LINKED_ROWS).map((s): ChatSource => ({ kind: "supplier", label: s.name, href: `/niiluulegch/${s.identity.slug}` })),
    ],
  };
}

/** One supplier across the whole city; `totalMnt` is every supplier's recorded contract total. */
export function supplierAnswer(s: Supplier, totalMnt: bigint): Answer {
  return {
    data: {
      slug: s.identity.slug,
      name: s.name,
      otherSpellings: s.names.slice(1),
      register: s.identity.register,
      groupedByNameOnly: s.identity.byName,
      registerMatchedByNameInStateRegistry: s.registerByName,
      contractTotal: formatMnt(s.contractAmountMnt),
      shareOfRecordedContractsPercent: share(s.contractAmountMnt, totalMnt),
      projectsWithContract: s.projectCount,
      contracts: s.contracts.slice(0, MAX_ROWS).map((c) => ({
        project: { id: c.project.id, slug: c.project.slug, name: c.project.name },
        amount: mnt(c.amountMnt),
        signedAt: date(c.signedAt),
        endDate: date(c.extendedEndDate ?? c.endDate),
        handedOverAt: date(c.handedOverAt),
        verificationStatus: c.verificationStatus,
      })),
      contractCount: s.contracts.length,
      bids: s.bids.slice(0, MAX_ROWS).map((b) => ({
        project: { id: b.tender.project.id, slug: b.tender.project.slug, name: b.tender.project.name },
        tenderCode: b.tender.tenderCode,
        price: mnt(b.priceMnt),
        evaluationStatus: b.evaluationStatus,
        isWinner: b.isWinner,
        tenderVerificationStatus: b.tender.verificationStatus,
      })),
      bidCount: s.bids.length,
      repeatWinnerSignal: supplierSignal(s),
      similarlyNamedSuppliers: s.similar,
    },
    sources: [{ kind: "supplier", label: s.name, href: `/niiluulegch/${s.identity.slug}` }],
  };
}

// ---------------------------------------------------------------- overview

const coverageGroup = (g: CoverageGroup) => ({
  title: g.title,
  countedIn: g.unit,
  note: g.note,
  items: g.items.map((i) => ({ label: i.label, have: i.have, outOf: i.of })),
});

/** Totals, data coverage and signal counts of one district, or of the whole city. */
export function overviewAnswer(rows: ProjectRows, coverageRows: CoverageRows, district?: District): Answer {
  const { resolved } = projectListItems(rows);
  const budgets = (own: typeof resolved) => budgetTotals(own.map((r) => r.budgets), "TOTAL_COST").map((t) => ({
    budgetLevel: BUDGET_LEVEL[t.level],
    total: formatMnt(t.totalMnt),
    projects: t.projectCount,
    projectsWithUnresolvedAmount: t.unresolvedCount,
    includesUnverified: t.includesUnverified,
  }));
  const coverage = computeCoverage(coverageRows);
  const withData = DISTRICTS.filter((d) => rows.some((p) => p.districtCode === d.code));

  return {
    data: {
      scope: scopeLabel(district),
      projects: rows.length,
      tenders: coverageRows.tenders.length,
      contracts: coverageRows.contracts.length,
      bids: coverageRows.bids.length,
      // Budget levels are separate sources of money and are never added together.
      totalCostByBudgetLevel: budgets(resolved),
      ...(district
        ? {}
        : {
            districts: withData.map((d) => ({
              code: d.code,
              name: d.name,
              projects: rows.filter((p) => p.districtCode === d.code).length,
              totalCostByBudgetLevel: budgets(resolved.filter((r) => r.project.districtCode === d.code)),
            })),
            districtsWithNoDataYet: DISTRICTS.filter((d) => !withData.includes(d)).map((d) => d.name),
          }),
      coverage: coverage.groups.map(coverageGroup),
      signals: coverage.signals.map((s) => ({
        ruleId: s.ruleId,
        title: RULE_TITLES[s.ruleId] ?? s.ruleId,
        fired: s.fired,
        notFired: s.notFired,
        notComputable: s.notComputable,
      })),
    },
    sources: [
      { kind: "page", label: scopeLabel(district), href: district ? districtPath(district) : CITY_PATH },
      { kind: "page", label: `Өгөгдлийн бүрдэл · ${scopeLabel(district)}`, href: scopePath(district, "/burdel") },
    ],
  };
}
