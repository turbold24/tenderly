import type { Prisma } from "@/generated/prisma/client";
import type { TransactionClient } from "@/lib/import/load";
import type { SignalResult } from "./types";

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
        inputs: { ...r.inputs, reason: r.reason, evidence: r.evidence },
        basedOnUnverified: r.basedOnUnverified,
        unverifiedSourceIds: r.unverifiedSourceIds,
        computedAt,
      }),
    ),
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
