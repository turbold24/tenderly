/**
 * What the signal rules see. Rules are pure functions of one project's facts
 * and the import's asOfDate; they never read the database or the clock.
 *
 * ProgressFact deliberately has no percent: every progress row we have is
 * financial execution (money paid / this year's budget), not physical
 * completion, so no rule may interpret it. Rules see only whether any money
 * had been paid (fundsPaid), which cannot be read as "work finished".
 */
import type {
  AmountScope,
  BidListStatus,
  BudgetLevel,
  BudgetLineKind,
  EvaluationStatus,
  SignalCategory,
  SignalStatus,
  VerificationStatus,
} from "@/generated/prisma/enums";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type BudgetLineFact = {
  kind: BudgetLineKind;
  amountScope: AmountScope;
  budgetLevel: BudgetLevel;
  amountMnt: bigint;
  decidedAt: Date;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type BidFact = {
  supplierName: string;
  priceMnt: bigint | null;
  evaluationStatus: EvaluationStatus;
  isWinner: boolean;
  sourceDocumentId: string;
};

export type TenderFact = {
  id: string;
  budgetAmountMnt: bigint | null;
  bidListStatus: BidListStatus;
  reportedBidderCount: number | null;
  /** Procurement method as the source writes it; null when not recorded. */
  method: string | null;
  publishedAt: Date | null;
  openedAt: Date | null;
  sourceDocumentId: string;
  verificationStatus: VerificationStatus;
  bids: BidFact[];
};

export type ContractFact = {
  tenderId: string | null;
  supplierName: string;
  amountMnt: bigint;
  signedAt: Date | null;
  startDate: Date | null;
  endDate: Date | null;
  extendedEndDate: Date | null;
  handedOverAt: Date | null;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type ProgressFact = {
  reportDate: Date;
  /** percent > 0: some of the year's budget had been paid by reportDate. */
  fundsPaid: boolean;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type ProjectFacts = {
  projectId: string;
  budgetLines: BudgetLineFact[];
  tenders: TenderFact[];
  contracts: ContractFact[];
  progressReports: ProgressFact[];
};

/** A row a rule's result rests on, so the UI can link its source. */
export type Evidence = {
  table: "budget_lines" | "tenders" | "contracts" | "progress_reports";
  /** Human-readable pointer to the row: a tender ID, a date, a supplier. */
  ref: string;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type RuleOutcome = {
  status: SignalStatus;
  /** Why the rule could not be computed; null unless NOT_COMPUTABLE. */
  reason: string | null;
  /** The actual values the rule used, for the formula shown on the page. */
  inputs: { [key: string]: Json };
  evidence: Evidence[];
};

export type Rule = {
  id: string;
  version: number;
  category: SignalCategory;
  evaluate: (facts: ProjectFacts, asOfDate: Date) => RuleOutcome;
};

export type SignalResult = RuleOutcome & {
  projectId: string;
  ruleId: string;
  ruleVersion: number;
  category: SignalCategory;
  /**
   * True when a FIRED or NOT_FIRED result relies on UNVERIFIED rows: leaving
   * those rows out would change the status. Always false for NOT_COMPUTABLE.
   */
  basedOnUnverified: boolean;
  /** Source documents of the UNVERIFIED rows in the evidence, when basedOnUnverified. */
  unverifiedSourceIds: string[];
};
