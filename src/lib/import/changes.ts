/**
 * What an import changed: the "what's new" list. The import reads a small
 * snapshot of the public data before it replaces the tables and again after
 * the signals are written; `diffSnapshots` compares the two.
 *
 * Only what a reader would call news becomes an entry: a project, budget
 * line, tender, contract or report that was not there, a handover date that
 * was not recorded, a signal that started or stopped firing, a risk level
 * that moved. Corrections to
 * a row that was already there (a fixed amount, a renamed supplier's
 * spelling aside) are not entries. REJECTED rows are left out of both
 * snapshots, so a row counts as new when it first becomes public.
 */
import type { ChangeKind, SignalStatus } from "@/generated/prisma/enums";
import { formatIsoDate } from "@/lib/dates";
import { foldName } from "@/lib/suppliers";
import type { TransactionClient } from "./load";

export type Snapshot = {
  projects: { id: string; name: string; districtCode: string }[];
  budgetLines: {
    projectId: string;
    kind: string;
    amountScope: string;
    budgetLevel: string;
    resolutionNo: string;
    decidedAt: Date;
    amountMnt: bigint;
  }[];
  tenders: { id: string; projectId: string; tenderCode: string | null }[];
  contracts: {
    projectId: string;
    tenderId: string | null;
    supplierRegister: string | null;
    supplierName: string;
    amountMnt: bigint;
    handedOverAt: Date | null;
  }[];
  progressReports: { projectId: string; reportDate: Date }[];
  signals: { projectId: string; ruleId: string; ruleVersion: number; status: SignalStatus }[];
  /** Each project's stored risk level, with the fingerprint of the rules that produced it. */
  riskIndexes: { projectId: string; level: string | null; fingerprint: string }[];
};

/** How a level change is written in ImportChange.ref: "MEDIUM>HIGH", NONE where there was no level. */
export const NO_LEVEL = "NONE";
export const levelChangeRef = (from: string | null, to: string | null): string => `${from ?? NO_LEVEL}>${to ?? NO_LEVEL}`;

export type Change = {
  kind: ChangeKind;
  projectId: string;
  projectName: string;
  districtCode: string;
  ref: string | null;
  amountMnt: bigint | null;
};

const notRejected = { verificationStatus: { not: "REJECTED" } } as const;

/** The public data as the diff sees it. Runs inside the import transaction. */
export async function readSnapshot(tx: TransactionClient): Promise<Snapshot> {
  return {
    projects: await tx.project.findMany({ select: { id: true, name: true, districtCode: true }, orderBy: { id: "asc" } }),
    budgetLines: await tx.budgetLine.findMany({
      where: notRejected,
      select: { projectId: true, kind: true, amountScope: true, budgetLevel: true, resolutionNo: true, decidedAt: true, amountMnt: true },
      orderBy: { id: "asc" },
    }),
    tenders: await tx.tender.findMany({ where: notRejected, select: { id: true, projectId: true, tenderCode: true }, orderBy: { id: "asc" } }),
    contracts: await tx.contract.findMany({
      where: notRejected,
      select: { projectId: true, tenderId: true, supplierRegister: true, supplierName: true, amountMnt: true, handedOverAt: true },
      orderBy: { id: "asc" },
    }),
    progressReports: await tx.progressReport.findMany({ where: notRejected, select: { projectId: true, reportDate: true }, orderBy: { id: "asc" } }),
    signals: await tx.signal.findMany({ select: { projectId: true, ruleId: true, ruleVersion: true, status: true }, orderBy: { id: "asc" } }),
    riskIndexes: await tx.projectRiskIndex.findMany({ select: { projectId: true, level: true, fingerprint: true }, orderBy: { projectId: "asc" } }),
  };
}

const SEP = "\u0000";
const key = (...parts: (string | null)[]) => parts.map((p) => p ?? "").join(SEP);

/** How many rows there are per key. Generated IDs change with every import, so rows are matched by what they say. */
function tally<T>(rows: T[], keyOf: (row: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(keyOf(row), (counts.get(keyOf(row)) ?? 0) + 1);
  return counts;
}

/** The rows of `after` beyond the number `before` already had under the same key. */
function added<T>(before: T[], after: T[], keyOf: (row: T) => string): T[] {
  const left = tally(before, keyOf);
  return after.filter((row) => {
    const k = keyOf(row);
    const n = left.get(k) ?? 0;
    if (n > 0) left.set(k, n - 1);
    return n === 0;
  });
}

// The amount is not part of either key: a corrected figure is not a new row.
const budgetKey = (l: Snapshot["budgetLines"][number]) =>
  key(l.projectId, l.kind, l.amountScope, l.budgetLevel, l.resolutionNo, formatIsoDate(l.decidedAt));
const contractKey = (c: Snapshot["contracts"][number]) =>
  key(c.projectId, c.tenderId, c.supplierRegister ? `r:${c.supplierRegister}` : `n:${foldName(c.supplierName)}`);

/**
 * The entries of one import, in the order the page lists them: projects
 * first, then per project its budget, tenders, contracts, reports and signals.
 */
export function diffSnapshots(before: Snapshot, after: Snapshot): Change[] {
  const was = new Map(before.projects.map((p) => [p.id, p]));
  const now = new Map(after.projects.map((p) => [p.id, p]));
  const changes: Change[] = [];
  const push = (kind: ChangeKind, projectId: string, ref: string | null = null, amountMnt: bigint | null = null) => {
    const p = now.get(projectId) ?? was.get(projectId);
    if (p) changes.push({ kind, projectId, projectName: p.name, districtCode: p.districtCode, ref, amountMnt });
  };
  // A new project is one entry; its rows are not listed again one by one.
  const kept = <T extends { projectId: string }>(rows: T[]) => rows.filter((r) => was.has(r.projectId) && now.has(r.projectId));

  for (const p of after.projects) if (!was.has(p.id)) push("PROJECT_ADDED", p.id);
  for (const p of before.projects) if (!now.has(p.id)) push("PROJECT_REMOVED", p.id);

  for (const l of added(kept(before.budgetLines), kept(after.budgetLines), budgetKey)) {
    push("BUDGET_LINE_ADDED", l.projectId, l.resolutionNo, l.amountMnt);
  }
  const hadTender = new Set(before.tenders.map((t) => t.id));
  for (const t of kept(after.tenders)) if (!hadTender.has(t.id)) push("TENDER_ADDED", t.projectId, t.tenderCode ?? t.id);

  const contractsBefore = kept(before.contracts);
  const contractsAfter = kept(after.contracts);
  const newContracts = new Set(added(contractsBefore, contractsAfter, contractKey));
  for (const c of newContracts) push("CONTRACT_ADDED", c.projectId, c.supplierName, c.amountMnt);
  // A handover date on a contract that was already there. A new contract's date is part of that entry.
  const handed = (rows: Snapshot["contracts"]) => rows.filter((c) => c.handedOverAt !== null);
  for (const c of added(handed(contractsBefore), handed(contractsAfter.filter((c) => !newContracts.has(c))), contractKey)) {
    push("CONTRACT_HANDED_OVER", c.projectId, c.supplierName);
  }

  for (const r of added(kept(before.progressReports), kept(after.progressReports), (r) => key(r.projectId, formatIsoDate(r.reportDate)))) {
    push("PROGRESS_REPORT_ADDED", r.projectId, formatIsoDate(r.reportDate));
  }

  // Only the same version of a rule is compared: a new or rewritten rule
  // changes many results at once without anything in the data changing.
  const signalBefore = new Map(before.signals.map((s) => [key(s.projectId, s.ruleId), s]));
  for (const s of kept(after.signals)) {
    const old = signalBefore.get(key(s.projectId, s.ruleId));
    if (!old || old.ruleVersion !== s.ruleVersion) continue;
    if (s.status === "FIRED" && old.status !== "FIRED") push("SIGNAL_FIRED", s.projectId, s.ruleId);
    if (s.status !== "FIRED" && old.status === "FIRED") push("SIGNAL_CLEARED", s.projectId, s.ruleId);
  }

  // The same guard for the index: a level is only compared with one the
  // same rules, weights and bands produced. A project with no stored index
  // on either side (an import from before the index was kept) is skipped.
  const indexBefore = new Map(before.riskIndexes.map((i) => [i.projectId, i]));
  for (const i of kept(after.riskIndexes)) {
    const old = indexBefore.get(i.projectId);
    if (!old || old.fingerprint !== i.fingerprint || old.level === i.level) continue;
    push("RISK_LEVEL_CHANGED", i.projectId, levelChangeRef(old.level, i.level));
  }
  return changes;
}
