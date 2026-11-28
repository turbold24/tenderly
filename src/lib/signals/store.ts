import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { TransactionClient } from "@/lib/import/load";
import { MIN_INDEX_COVERAGE, MIN_INDEX_INDICATORS, RISK_LEVELS } from "./config";
import { CORE_INDICATORS } from "./core";
import { RULES } from "./rules";
import { scoreProject } from "./score";
import type { Rule, SignalResult } from "./types";

/** Writes signal results; runs inside the import transaction (Signal rows were already cleared). */
export async function writeSignals(
  tx: TransactionClient,
  results: SignalResult[],
  computedAt: Date,
): Promise<void> {
  await tx.signal.createMany({
    data: results.map(
      (r): Prisma.SignalCreateManyInput => ({
        projectId: r.projectId,
        ruleId: r.ruleId,
        ruleVersion: r.ruleVersion,
        category: r.category,
        status: r.status,
        indicatorScore: r.indicatorScore,
        notApplicable: r.notApplicable,
        inputs: { ...r.inputs, reason: r.reason, evidence: r.evidence },
        basedOnUnverified: r.basedOnUnverified,
        unverifiedSourceIds: r.unverifiedSourceIds,
        computedAt,
      }),
    ),
  });
}

/**
 * What an index depends on besides the data: which rules score an indicator
 * and at what version, their weights, the category weights, the bands and
 * the coverage floor. When any of these changes, every project's index may
 * move with nothing in the data having changed, so the "what's new" diff
 * only compares two imports whose fingerprints match.
 */
export function indexFingerprint(rules: readonly Rule[] = RULES): string {
  const versions = new Map(rules.map((r) => [r.id, r.version]));
  const parts = [
    "core",
    ...CORE_INDICATORS.map(
      (i) =>
        `${i.code}:${i.weight}:${i.critical ? "c" : ""}:${i.rules.map((r) => `${r.id}@${versions.get(r.id) ?? 0}${r.cap ? `<=${r.cap}` : ""}`).join("+")}`,
    ),
    RISK_LEVELS.map((l) => `${l.key}<${l.max}`).join(","),
    String(MIN_INDEX_COVERAGE),
    String(MIN_INDEX_INDICATORS),
  ];
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

/** One row per project of the results, in the order the projects first appear. */
export function riskIndexRows(results: SignalResult[], computedAt: Date): Prisma.ProjectRiskIndexCreateManyInput[] {
  const byProject = new Map<string, SignalResult[]>();
  for (const r of results) {
    const list = byProject.get(r.projectId);
    if (list) list.push(r);
    else byProject.set(r.projectId, [r]);
  }
  const fingerprint = indexFingerprint();
  return [...byProject].map(([projectId, signals]) => {
    const index = scoreProject(signals);
    return {
      projectId,
      value: index.value,
      level: index.level?.key ?? null,
      coverage: index.coverage,
      coveredCount: index.coveredCount,
      liveCount: index.applicableCount,
      liftedByCritical: index.liftedByCritical,
      fingerprint,
      computedAt,
    };
  });
}

/**
 * Stores each project's index beside its signals, in the import transaction,
 * so the next import can tell whether a level changed (lib/import/changes.ts),
 * and adds to the history the page draws the index's past from.
 */
export async function writeRiskIndexes(
  tx: TransactionClient,
  results: SignalResult[],
  computedAt: Date,
  /** The import's asOfDate: the date the history entry is shown under. */
  asOfDate: Date,
): Promise<void> {
  const rows = riskIndexRows(results, computedAt);
  await tx.projectRiskIndex.createMany({ data: rows });

  // The history gets an entry only where the index differs from the project's last one.
  const last = await tx.projectRiskIndexHistory.findMany({ distinct: ["projectId"], orderBy: [{ projectId: "asc" }, { computedAt: "desc" }, { id: "desc" }] });
  const lastOf = new Map(last.map((row) => [row.projectId, row]));
  const changed = rows.filter((row) => {
    const before = lastOf.get(row.projectId);
    return (
      !before ||
      before.value !== (row.value ?? null) ||
      before.level !== (row.level ?? null) ||
      before.coveredCount !== row.coveredCount ||
      before.liveCount !== row.liveCount ||
      before.fingerprint !== row.fingerprint
    );
  });
  await tx.projectRiskIndexHistory.createMany({
    data: changed.map((row) => ({
      projectId: row.projectId,
      asOfDate,
      value: row.value,
      level: row.level,
      coverage: row.coverage,
      coveredCount: row.coveredCount,
      liveCount: row.liveCount,
      fingerprint: row.fingerprint,
      computedAt,
    })),
  });
}

export type SignalSummary = Record<SignalResult["status"], number> & { basedOnUnverified: number };

export function summarizeSignals(results: SignalResult[]): SignalSummary {
  const summary: SignalSummary = { FIRED: 0, NOT_FIRED: 0, NOT_COMPUTABLE: 0, basedOnUnverified: 0 };
  for (const r of results) {
    summary[r.status] += 1;
    if (r.basedOnUnverified) summary.basedOnUnverified += 1;
  }
  return summary;
}
