/**
 * The issues a reader can report about a project, and which of them to offer
 * first. Pure: the project page passes where the project stands and which
 * signals fired, and gets the catalogue back in the order to show it.
 *
 * A suggestion is a head start, not a finding. The starter sentence is the
 * reader's observation in their own voice, worded so that it never names a
 * company or states a violation; they can change it before sending.
 */

/** How far the project has got, from its money trail. */
export type ProjectStage = "budget" | "tender" | "work" | "done";

export type Issue = {
  key: string;
  /** The chip's text, and the row label where reviewed reports are counted. */
  label: string;
  /** What the text box is filled with when the chip is picked. Empty for "other". */
  starter: string;
  /** Stages at which this is what a reader most likely came to say. */
  stages: ProjectStage[];
  /** Fired signals (rule IDs) that point at the same thing. */
  signals: string[];
};

export const OTHER_ISSUE = "other";

/** In the order shown when nothing about the project promotes one over another. */
export const ISSUES: Issue[] = [
  {
    key: "not-started",
    label: "Ажил эхлээгүй эсвэл зогссон",
    starter: "Энэ ажил газар дээрээ эхлээгүй эсвэл зогссон байна.",
    stages: ["work"],
    signals: ["progress-stale", "funding-without-contract"],
  },
  {
    key: "late",
    label: "Хугацаа хэтэрсэн",
    starter: "Энэ ажил товлосон хугацаандаа дуусаагүй байна.",
    stages: ["work"],
    signals: ["possibly-overdue", "contract-extended-repeatedly", "supplier-earlier-contract-unfinished"],
  },
  {
    key: "quality",
    label: "Чанар муу",
    starter: "Гүйцэтгэсэн ажлын чанар хангалтгүй байна.",
    stages: ["work", "done"],
    signals: [],
  },
  {
    key: "unusable",
    label: "Дууссан гэсэн ч ашиглах боломжгүй",
    starter: "Ажил дууссан гэж бүртгэгдсэн ч ашиглах боломжгүй байна.",
    stages: ["done"],
    signals: [],
  },
  {
    key: "mismatch",
    label: "Сайтын мэдээлэл бодит байдалтай зөрж байна",
    starter: "Сайт дээрх мэдээлэл газар дээрх байдалтай зөрж байна.",
    stages: [],
    signals: ["tender-unverified"],
  },
  {
    key: "safety",
    label: "Аюулгүй байдал, орчны асуудал",
    starter: "Ажлын талбайд аюулгүй байдал эсвэл орчны асуудал байна.",
    stages: ["work"],
    signals: [],
  },
  {
    key: "unfair-tender",
    label: "Тендер шударга бус явагдсан",
    starter: "Энэ ажлын тендер шударга бус явагдсан гэж үзэж байна.",
    stages: ["tender"],
    signals: [
      "single-bidder",
      "weak-competition-near-budget",
      "winner-not-lowest-bid",
      "most-bidders-eliminated",
      "bid-prices-clustered",
      "short-bidding-window",
      "non-open-method",
      "contract-without-tender",
      "contract-during-complaint",
    ],
  },
  {
    key: "cost",
    label: "Өртөг хэт өндөр",
    starter: "Энэ ажлын өртөг хэт өндөр санагдаж байна.",
    stages: ["budget", "tender"],
    signals: ["contract-above-tender-budget", "contract-near-tender-budget", "funding-above-contract"],
  },
  { key: OTHER_ISSUE, label: "Бусад", starter: "", stages: [], signals: [] },
];

/** How many of the promoted issues the form sets apart. */
const MAX_SUGGESTED = 3;

const BY_KEY = new Map(ISSUES.map((issue) => [issue.key, issue]));

export function getIssue(key: string): Issue | undefined {
  return BY_KEY.get(key);
}

/** The label of a stored issue key; a key no longer in the catalogue is shown as it is. */
export function issueLabel(key: string): string {
  return BY_KEY.get(key)?.label ?? key;
}

/**
 * The stage a project is at: handed over once every contract is; under way
 * with a contract; at tender with a tender; otherwise only budgeted.
 */
export function projectStage(project: { tenders: unknown[]; contracts: { handedOverAt: Date | null }[] }): ProjectStage {
  if (project.contracts.length > 0) return project.contracts.every((c) => c.handedOverAt !== null) ? "done" : "work";
  return project.tenders.length > 0 ? "tender" : "budget";
}

/**
 * The whole catalogue, most likely first: an issue a fired signal points at,
 * then one that fits the stage, then the rest in catalogue order. "Бусад" is
 * always last. `suggested` marks the first few the project itself promoted:
 * marking most of the list would point at nothing.
 */
export function suggestedIssues(context: { stage: ProjectStage; firedRuleIds: readonly string[] }): (Issue & { suggested: boolean })[] {
  const fired = new Set(context.firedRuleIds);
  const rank = (issue: Issue) => {
    if (issue.key === OTHER_ISSUE) return -1;
    return (issue.signals.some((id) => fired.has(id)) ? 2 : 0) + (issue.stages.includes(context.stage) ? 1 : 0);
  };
  return ISSUES.map((issue, index) => ({ issue, index, rank: rank(issue) }))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map(({ issue, rank: r }, position) => ({ ...issue, suggested: r > 0 && position < MAX_SUGGESTED }));
}
