/**
 * repeat-winner (ATTENTION), per supplier, across every project in the
 * dataset. It is not stored: the supplier page computes it from the contracts
 * it shows, so it can never disagree with them.
 *
 * FIRED when the supplier holds contracts on at least repeatWinnerMinProjects
 * projects AND those contracts are at least repeatWinnerSharePercent of the
 * amount of all contracts in the dataset. Both parts are compared exactly in
 * integers.
 *
 * - "All contracts" means the contracts recorded here, not every contract the
 *   district signed. The wording says so.
 * - REJECTED contracts are removed before the rule runs; UNVERIFIED ones
 *   count, and the result is flagged basedOnUnverified when leaving them out
 *   would change its status (same convention as engine.ts).
 * - NOT_COMPUTABLE when fewer than repeatWinnerMinContracts contracts are
 *   recorded (a share of a handful says nothing), when the supplier has no
 *   contract, or when a NOT_FIRED result would become FIRED if look-alike
 *   names (see lib/suppliers.ts) were the same company: a NOT_FIRED never
 *   hides something that could not be decided.
 */
import type { SignalCategory, VerificationStatus } from "@/generated/prisma/enums";
import { SIGNAL_CONFIG } from "./config";
import type { Evidence, Json, RuleOutcome } from "./types";

export const REPEAT_WINNER = { id: "repeat-winner", version: 1, category: "ATTENTION" } as const satisfies {
  id: string;
  version: number;
  category: SignalCategory;
};

export type SupplierContractFact = {
  projectId: string;
  supplierKey: string;
  similarKey: string;
  /** True when the supplier is identified by name only. */
  byName: boolean;
  /** True when its register number was matched from a registry by the name, not given by a contract or bid document. */
  registerByName: boolean;
  amountMnt: bigint;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type SupplierSignal = RuleOutcome & {
  ruleId: string;
  ruleVersion: number;
  category: SignalCategory;
  basedOnUnverified: boolean;
  unverifiedSourceIds: string[];
};

function tally(contracts: SupplierContractFact[]) {
  return {
    projectCount: new Set(contracts.map((c) => c.projectId)).size,
    amountMnt: contracts.reduce((sum, c) => sum + c.amountMnt, 0n),
  };
}

/** `contracts` is every contract in the dataset; REJECTED rows are ignored. */
export function repeatWinner(supplierKey: string, contracts: SupplierContractFact[]): RuleOutcome {
  const { repeatWinnerMinProjects: minProjects, repeatWinnerSharePercent: threshold, repeatWinnerMinContracts: minContracts } =
    SIGNAL_CONFIG;
  const all = contracts.filter((c) => c.verificationStatus !== "REJECTED");
  const own = all.filter((c) => c.supplierKey === supplierKey);
  const total = tally(all);
  const mine = tally(own);

  const fires = (t: { projectCount: number; amountMnt: bigint }) =>
    t.projectCount >= minProjects && t.amountMnt * 100n >= total.amountMnt * BigInt(threshold);

  const evidence: Evidence[] = own.map((c) => ({
    table: "contracts",
    ref: c.projectId,
    sourceDocumentId: c.sourceDocumentId,
    sourcePage: c.sourcePage,
    verificationStatus: c.verificationStatus,
  }));

  const similar = own.length > 0 ? all.filter((c) => c.supplierKey !== supplierKey && c.similarKey === own[0]!.similarKey) : [];

  const inputs: { [key: string]: Json } = {
    minProjects,
    thresholdPercent: threshold,
    minContracts,
    totalContractCount: all.length,
    totalAmountMnt: total.amountMnt.toString(),
    contractCount: own.length,
    projectCount: mine.projectCount,
    amountMnt: mine.amountMnt.toString(),
    // Rounded down to 0.1 %, so the shown figure never crosses the threshold
    // in the wrong direction.
    sharePercent: total.amountMnt > 0n ? Number((mine.amountMnt * 1000n) / total.amountMnt) / 10 : null,
    identityByName: own.some((c) => c.byName),
    registerByName: own.some((c) => c.registerByName),
    similarNameContractCount: similar.length,
  };

  const notComputable = (reason: string): RuleOutcome => ({ status: "NOT_COMPUTABLE", reason, inputs, evidence });

  if (own.length === 0) return notComputable("no_contract");
  if (all.length < minContracts) return notComputable("too_few_contracts");
  if (total.amountMnt <= 0n) return notComputable("no_contract_amount");

  if (fires(mine)) return { status: "FIRED", reason: null, inputs, evidence };
  if (similar.length > 0 && fires(tally([...own, ...similar]))) return notComputable("supplier_identity_ambiguous");
  return { status: "NOT_FIRED", reason: null, inputs, evidence };
}

/** The rule's result with the UNVERIFIED flag, shaped like a stored signal. */
export function evaluateSupplier(supplierKey: string, contracts: SupplierContractFact[]): SupplierSignal {
  const outcome = repeatWinner(supplierKey, contracts);
  const decided = outcome.status !== "NOT_COMPUTABLE";
  const verifiedOnly = contracts.filter((c) => c.verificationStatus === "VERIFIED");
  const basedOnUnverified = decided && repeatWinner(supplierKey, verifiedOnly).status !== outcome.status;
  const unverifiedSourceIds = basedOnUnverified
    ? [...new Set(outcome.evidence.filter((e) => e.verificationStatus === "UNVERIFIED").map((e) => e.sourceDocumentId))]
    : [];
  return {
    ...outcome,
    ruleId: REPEAT_WINNER.id,
    ruleVersion: REPEAT_WINNER.version,
    category: REPEAT_WINNER.category,
    basedOnUnverified,
    unverifiedSourceIds,
  };
}
