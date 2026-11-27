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
  SearchStatus,
  SignalCategory,
  SignalStatus,
  VerificationStatus,
} from "@/generated/prisma/enums";
import type { IndicatorFamily } from "./config";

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
  /** Who is buying; the grouping key of the indicators that compare one buyer's contracts. */
  procuringEntity: string;
  /** What is being bought, as the source words it. Null = not known. */
  category: string | null;
  budgetAmountMnt: bigint | null;
  bidListStatus: BidListStatus;
  reportedBidderCount: number | null;
  /** Procurement method as the source writes it; null when not recorded. */
  method: string | null;
  publishedAt: Date | null;
  openedAt: Date | null;
  /** When the evaluation ended and a winner was chosen. Null = not known. */
  awardedAt: Date | null;
  /** When the award notice was published. Null = not known, never "not published". */
  awardNoticePublishedAt: Date | null;
  sourceDocumentId: string;
  verificationStatus: VerificationStatus;
  bids: BidFact[];
};

export type ContractFact = {
  tenderId: string | null;
  supplierName: string;
  /** Supplier identity key (lib/suppliers.ts): the register, or the folded name. */
  supplierKey: string;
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
  /**
   * Money paid by reportDate, in whole MNT, cumulative within its calendar
   * year. Null until the sheet has the column. Rules must never add two
   * reports of the same year together: the later one already contains the
   * earlier.
   */
  paidAmountMnt: bigint | null;
  /** That year's budget, the denominator of the percent. Null = not known. */
  yearBudgetAmountMnt: bigint | null;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export type ProjectFacts = {
  projectId: string;
  fiscalYear: number;
  budgetLines: BudgetLineFact[];
  tenders: TenderFact[];
  contracts: ContractFact[];
  progressReports: ProgressFact[];
  /**
   * Whether the team looked for each kind of record. "Looked, not found" is
   * what separates a missing document from one nobody has searched for; the
   * G-family rules may only fire on the first.
   */
  search: { tender: SearchStatus; contract: SearchStatus; progress: SearchStatus };
};

/**
 * What the whole dataset says, for the rules that cannot decide from one
 * project alone (a median across tenders, a supplier's earlier contracts).
 * Built once per import, from the same rows the per-project facts come from,
 * so a corpus rule never sees a row a project rule would have filtered out.
 */
export type Corpus = {
  /** Working days from publication to opening, per procurement method. */
  biddingWindow: Map<string, { median: number; count: number }>;
  /** Every contract in the dataset by supplier key, in the order they were signed. */
  contractsBySupplier: Map<string, CorpusContract[]>;
  /**
   * Every contract by `categoryYearKey(category, fiscalYear)`. Contracts
   * whose tender records no category are in no group: an unnamed category
   * is not a category of its own.
   */
  contractsByCategoryYear: Map<string, CorpusContract[]>;
};

export type CorpusContract = {
  projectId: string;
  supplierKey: string;
  /** From the tender it names; null when unlinked or the tender has none. */
  category: string | null;
  procuringEntity: string | null;
  fiscalYear: number;
  amountMnt: bigint;
  signedAt: Date | null;
  endDate: Date | null;
  extendedEndDate: Date | null;
  handedOverAt: Date | null;
  sourceDocumentId: string;
  sourcePage: string | null;
  verificationStatus: VerificationStatus;
};

export const EMPTY_CORPUS: Corpus = {
  biddingWindow: new Map(),
  contractsBySupplier: new Map(),
  contractsByCategoryYear: new Map(),
};

/** Case and spacing folded, so "Замын ажил" and "замын  ажил" are one category. */
export function categoryYearKey(category: string, fiscalYear: number): string {
  return `${category.toLowerCase().replace(/\s+/g, " ").trim()}|${fiscalYear}`;
}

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
  /**
   * How strongly a FIRED result scores in the index: 1 for the workbook's
   * "өндөр эрсдэл" condition, 0.5 for its "дунд" one. Omitted means 1, and
   * it is ignored unless the status is FIRED. A legal-violation indicator
   * only ever scores 0 or 1 (workbook, sheet `methodology`, row 1).
   */
  score?: 0.5 | 1;
};

/**
 * What an indicator of the team's workbook says about a rule: its code, the
 * category it scores in, its weight and whether it is one of the six
 * "Чухал дохио" that lift a project to at least "Өндөр" on their own.
 *
 * Several rules may carry the same code where one indicator describes two
 * conditions we test apart (A4.3). score.ts scores such a code once, on the
 * worst of them.
 */
export type IndicatorMeta = {
  /** The workbook's code, e.g. "A1.1". */
  code: string;
  family: IndicatorFamily;
  /** 1 weak, 2 medium, 3 strong (workbook, sheet `methodology`, row 3). */
  weight: 1 | 2 | 3;
  critical: boolean;
  /** LEGAL scores 0 or 1 only; RISK may score 0.5. */
  kind: "LEGAL" | "RISK";
  /** The law article or study the indicator rests on, as the workbook writes it. */
  legalBasis: string;
};

export type Rule = {
  id: string;
  version: number;
  category: SignalCategory;
  /** The workbook indicator this rule scores, or null for a rule outside the index. */
  indicator: IndicatorMeta | null;
  evaluate: (facts: ProjectFacts, asOfDate: Date, corpus: Corpus) => RuleOutcome;
};

export type SignalResult = RuleOutcome & {
  projectId: string;
  ruleId: string;
  ruleVersion: number;
  category: SignalCategory;
  indicator: IndicatorMeta | null;
  /** 1 or 0.5 when FIRED, 0 when NOT_FIRED, null when NOT_COMPUTABLE. */
  indicatorScore: number | null;
  /**
   * True when a FIRED or NOT_FIRED result relies on UNVERIFIED rows: leaving
   * those rows out would change the status. Always false for NOT_COMPUTABLE.
   */
  basedOnUnverified: boolean;
  /** Source documents of the UNVERIFIED rows in the evidence, when basedOnUnverified. */
  unverifiedSourceIds: string[];
};
