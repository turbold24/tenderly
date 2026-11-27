import { describe, expect, it } from "vitest";
import { answerBlocks } from "@/components/chat/chat-message";
import { MAX_ROWS, projectAnswer, projectsAnswer, searchAnswer, supplierAnswer, suppliersAnswer } from "@/lib/chat/answers";
import { SYSTEM_PROMPT, requestContext } from "@/lib/chat/prompt";
import { CHAT_LIMITS } from "@/lib/chat/protocol";
import { pageContext, parseChatRequest } from "@/lib/chat/request";
import type { ProjectExport } from "@/lib/data/export";
import { projectListItems } from "@/lib/data/project-items";
import type { SupplierRows, getProjectList } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { getDistrict } from "@/lib/districts";
import { formatMnt } from "@/lib/format";
import { DISCLAIMER } from "@/lib/labels";
import { buildSearchIndex } from "@/lib/search";
import { RULES } from "@/lib/signals/rules";

type ProjectRows = Awaited<ReturnType<typeof getProjectList>>;
type ProjectRow = ProjectRows[number];

// ---------------------------------------------------------------- builders

/** A project with one DISTRICT total-cost line of `amount` (none when null). */
function project(n: number, amount: bigint | null, over: Partial<ProjectRow> = {}): ProjectRow {
  const id = `BZD-2026-${String(n).padStart(3, "0")}`;
  return {
    id,
    slug: id.toLowerCase(),
    name: `Төсөл ${n}`,
    fiscalYear: 2026,
    districtCode: "BZD",
    adminUnitCode: null,
    adminUnit: null,
    tenderSearchStatus: "NOT_SEARCHED",
    contractSearchStatus: "NOT_SEARCHED",
    progressSearchStatus: "NOT_SEARCHED",
    budgetLines:
      amount === null
        ? []
        : [{ kind: "APPROVED", amountScope: "TOTAL_COST", budgetLevel: "DISTRICT", amountMnt: amount, decidedAt: new Date("2025-12-18"), verificationStatus: "VERIFIED" }],
    signals: [],
    ...over,
  } as ProjectRow;
}

const BZD = getDistrict("BZD");

const rows: ProjectRows = [
  project(1, 500_000_000n, { tenderSearchStatus: "FOUND", contractSearchStatus: "FOUND" }),
  project(2, 2_000_000_000n, { tenderSearchStatus: "FOUND", contractSearchStatus: "SEARCHED_NOT_FOUND" }),
  project(3, 1_200_000_000n, {
    tenderSearchStatus: "FOUND",
    signals: [{ ruleId: "short-bidding-window", category: "ATTENTION", basedOnUnverified: false }],
  } as Partial<ProjectRow>),
  project(4, null),
];

type Listed = { id: string; totalCost: string | null; steps: Record<string, string>; firedSignals: string[] };
const listed = (data: Record<string, unknown>) => data.projects as Listed[];

// ---------------------------------------------------------------- projects

describe("list_projects", () => {
  it("counts every project of the scope and totals their cost per budget level", () => {
    const { data } = projectsAnswer(rows, {}, BZD);
    expect(data.projectsInScope).toBe(4);
    expect(data.matching).toBe(4);
    expect(data.totalCostOfMatching).toEqual([
      { budgetLevel: "Дүүргийн төсөв", total: formatMnt(3_700_000_000n), projects: 3, projectsWithUnresolvedAmount: 0, includesUnverified: false },
    ]);
  });

  it("shows the same headline amounts as the project list page", () => {
    const { items } = projectListItems(rows);
    const { data } = projectsAnswer(rows, {});
    expect(listed(data).map((p) => p.totalCost)).toEqual(items.map((i) => (i.headline.amountMnt ? formatMnt(BigInt(i.headline.amountMnt)) : null)));
  });

  it("filters by amount and says how many projects it could not place", () => {
    const { data } = projectsAnswer(rows, { minAmountMnt: 1_000_000_000 });
    expect(listed(data).map((p) => p.id)).toEqual(["BZD-2026-002", "BZD-2026-003"]);
    expect(data.leftOutBecauseAmountUnknown).toBe(1);
  });

  it("filters by the state of a step; NO_DATA is anything but FOUND", () => {
    const noContract = projectsAnswer(rows, { steps: [{ step: "tender", state: "FOUND" }, { step: "contract", state: "NO_DATA" }] });
    expect(listed(noContract.data).map((p) => p.id)).toEqual(["BZD-2026-002", "BZD-2026-003"]);
    const searched = projectsAnswer(rows, { steps: [{ step: "contract", state: "SEARCHED_NOT_FOUND" }] });
    expect(listed(searched.data).map((p) => p.id)).toEqual(["BZD-2026-002"]);
  });

  it("tells a step with nothing recorded from one that was searched", () => {
    const { data } = projectsAnswer(rows, { nameContains: "төсөл 4" });
    expect(listed(data)[0]!.steps).toEqual({ budget: "NOTHING_RECORDED", tender: "NOT_SEARCHED", contract: "NOT_SEARCHED", funding: "NOT_SEARCHED" });
  });

  it("filters by fired signal category and rule", () => {
    expect(listed(projectsAnswer(rows, { signalCategory: "ATTENTION" }).data).map((p) => p.id)).toEqual(["BZD-2026-003"]);
    expect(projectsAnswer(rows, { signalCategory: "NONE" }).data.matching).toBe(3);
    expect(projectsAnswer(rows, { ruleId: "short-bidding-window" }).data.matching).toBe(1);
    expect(projectsAnswer(rows, { ruleId: "possibly-overdue" }).data.matching).toBe(0);
  });

  it("sorts by amount with unknown amounts last, and keeps the full count when cut short", () => {
    const { data } = projectsAnswer(rows, { sort: "amount-desc", limit: 2 });
    expect(listed(data).map((p) => p.id)).toEqual(["BZD-2026-002", "BZD-2026-003"]);
    expect(data.matching).toBe(4);
    expect(data.shown).toBe(2);
    const ascending = projectsAnswer(rows, { sort: "amount-asc" });
    expect(listed(ascending.data).at(-1)!.id).toBe("BZD-2026-004");
  });

  it("returns the count and totals without rows or project links when asked for none", () => {
    const { data, sources } = projectsAnswer(rows, { limit: 0 }, BZD);
    expect(data.matching).toBe(4);
    expect(listed(data)).toEqual([]);
    expect(data.totalCostOfMatching).toHaveLength(1);
    expect(sources).toEqual([{ kind: "page", label: "Төслийн жагсаалт · Баянзүрх дүүрэг", href: "/duureg/bzd/tusul" }]);
  });

  it("never hands over more than a page of rows", () => {
    const many = Array.from({ length: MAX_ROWS + 15 }, (_, i) => project(i + 1, 1_000n));
    const { data } = projectsAnswer(many, { limit: 500 });
    expect(listed(data)).toHaveLength(MAX_ROWS);
    expect(data.matching).toBe(MAX_ROWS + 15);
  });

  it("links the list page of the scope and the first projects shown", () => {
    const { sources } = projectsAnswer(rows, { limit: 1 }, BZD);
    expect(sources).toEqual([
      { kind: "page", label: "Төслийн жагсаалт · Баянзүрх дүүрэг", href: "/duureg/bzd/tusul" },
      { kind: "project", label: "Төсөл 1", href: "/tusul/bzd-2026-001" },
    ]);
  });
});

// --------------------------------------------------------------- suppliers

const doc = { id: "S-1", title: "Гэрээ", url: "https://example.org/s-1" };

function contract(projectId: string, supplierName: string, amountMnt: bigint, supplierRegister: string | null = null) {
  return {
    projectId,
    supplierName,
    supplierRegister,
    amountMnt,
    signedAt: new Date("2026-06-01"),
    endDate: null,
    extendedEndDate: null,
    handedOverAt: null,
    verificationStatus: "VERIFIED",
    sourceDocumentId: "S-1",
    sourcePage: null,
    sourceDocument: doc,
    project: { id: projectId, slug: projectId.toLowerCase(), name: `Төсөл ${projectId}`, districtCode: "BZD" },
  };
}

const supplierRows = {
  contracts: [contract("BZD-2026-001", "Альфа ХХК", 300n, "1234567"), contract("BZD-2026-002", "Альфа ХХК", 100n, "1234567"), contract("BZD-2026-003", "Бета ХХК", 100n)],
  bids: [
    {
      supplierName: "Гамма ХХК",
      supplierRegister: null,
      priceMnt: 90n,
      evaluationStatus: "VALID",
      isWinner: false,
      sourceDocument: doc,
      tender: { id: "T-1", tenderCode: "CODE/1", verificationStatus: "VERIFIED", project: { id: "BZD-2026-003", slug: "bzd-2026-003", name: "Төсөл 3", districtCode: "BZD" } },
    },
  ],
} as unknown as SupplierRows;

describe("list_suppliers and get_supplier", () => {
  const suppliers = buildSuppliers(supplierRows);
  type Row = { name: string; contractTotal: string; shareOfRecordedContractsPercent: number; contracts: number };
  const listedSuppliers = (data: Record<string, unknown>) => data.suppliers as Row[];

  it("ranks by contract total with each supplier's share of all recorded contracts", () => {
    const { data } = suppliersAnswer(suppliers, {});
    expect(data.suppliersInScope).toBe(3);
    expect(data.withContracts).toBe(2);
    expect(data.recordedContractTotal).toBe("500 ₮");
    expect(listedSuppliers(data).map((s) => [s.name, s.contractTotal, s.shareOfRecordedContractsPercent])).toEqual([
      ["Альфа ХХК", "400 ₮", 80],
      ["Бета ХХК", "100 ₮", 20],
      ["Гамма ХХК", "0 ₮", 0],
    ]);
  });

  it("filters by name or register and can leave out bidders without contracts", () => {
    expect(listedSuppliers(suppliersAnswer(suppliers, { nameContains: "бета" }).data).map((s) => s.name)).toEqual(["Бета ХХК"]);
    expect(listedSuppliers(suppliersAnswer(suppliers, { nameContains: "1234567" }).data).map((s) => s.name)).toEqual(["Альфа ХХК"]);
    expect(suppliersAnswer(suppliers, { onlyWithContracts: true }).data.matching).toBe(2);
  });

  it("gives one supplier's contracts and its page as the source", () => {
    const alpha = suppliers[0]!;
    const { data, sources } = supplierAnswer(alpha, 500n);
    expect(data.contractCount).toBe(2);
    expect(data.contractTotal).toBe("400 ₮");
    expect(data.shareOfRecordedContractsPercent).toBe(80);
    expect(sources).toEqual([{ kind: "supplier", label: "Альфа ХХК", href: `/niiluulegch/${alpha.identity.slug}` }]);
  });
});

// ------------------------------------------------------------------ search

describe("search", () => {
  const entries = buildSearchIndex({
    projects: [{ slug: "bzd-2026-001", id: "BZD-2026-001", name: "Цэцэрлэгийн өргөтгөл", districtName: "Баянзүрх" }],
    suppliers: [{ slug: "rd-1234567", names: ["Альфа ХХК"], register: "1234567" }],
    tenders: [{ tenderCode: "CODE/1", project: { slug: "bzd-2026-001", name: "Цэцэрлэгийн өргөтгөл" } }],
  });

  it("returns the slug each lookup tool needs", () => {
    const { data, sources } = searchAnswer(entries, "цэцэрлэг");
    expect(data.projects).toEqual([{ name: "Цэцэрлэгийн өргөтгөл", detail: "BZD-2026-001 · Баянзүрх дүүрэг", slug: "bzd-2026-001" }]);
    expect(sources).toEqual([{ kind: "project", label: "Цэцэрлэгийн өргөтгөл", href: "/tusul/bzd-2026-001" }]);
    expect(searchAnswer(entries, "1234567").data.suppliers).toEqual([{ name: "Альфа ХХК", detail: "РД 1234567", slug: "rd-1234567" }]);
    expect(searchAnswer(entries, "code/1").data.tenders).toEqual([{ tenderCode: "CODE/1", projectName: "Цэцэрлэгийн өргөтгөл", projectSlug: "bzd-2026-001" }]);
  });
});

// ----------------------------------------------------------------- project

describe("get_project", () => {
  const exported = {
    format: "tenderly-project/1",
    notice: DISCLAIMER,
    dataAsOf: "2026-11-26",
    currency: "MNT",
    project: { id: "BZD-2026-001", slug: "bzd-2026-001", name: "Цэцэрлэгийн өргөтгөл" },
    budgetLines: [{ kind: "APPROVED", amountMnt: "298000000", verificationStatus: "UNVERIFIED" }],
    tenders: [{ id: "T-1", budgetAmountMnt: null, bids: [{ supplierName: "Альфа ХХК", priceMnt: "290000000" }] }],
    contracts: [{ supplierName: "Альфа ХХК", amountMnt: "290000000" }],
    financingReports: [],
    physicalMilestone: null,
    signals: [{ ruleId: "possibly-overdue", status: "FIRED", title: "Гарчиг", lines: [], reason: null, inputs: { secret: "raw" } }],
    sources: [
      { id: "S-1", title: "Тогтоол", publisher: "ИТХ", docType: "BUDGET_RESOLUTION", url: "https://example.org/s-1", archiveUrl: null, publishedAt: null, retrievedAt: "2026-11-14" },
      { id: "S-2", title: "Файл", publisher: "ИТХ", docType: "OTHER", url: "javascript:alert(1)", archiveUrl: null, publishedAt: null, retrievedAt: "2026-11-14" },
    ],
  } as unknown as ProjectExport;

  it("formats amounts, keeps the verification status and drops the raw signal inputs", () => {
    const { data } = projectAnswer(exported);
    expect(data.budgetLines).toEqual([{ kind: "APPROVED", amount: "298,000,000 ₮", verificationStatus: "UNVERIFIED" }]);
    expect(data.tenders).toEqual([{ id: "T-1", budgetAmount: null, bids: [{ supplierName: "Альфа ХХК", price: "290,000,000 ₮" }] }]);
    expect(JSON.stringify(data)).not.toContain("secret");
    expect(data.notice).toBe(DISCLAIMER);
  });

  it("links the project page and only documents with a web address", () => {
    expect(projectAnswer(exported).sources).toEqual([
      { kind: "project", label: "Цэцэрлэгийн өргөтгөл", href: "/tusul/bzd-2026-001" },
      { kind: "document", label: "Тогтоол", href: "https://example.org/s-1" },
    ]);
  });
});

// ----------------------------------------------------------------- request

describe("request", () => {
  const ask = (text: string) => ({ role: "user", text });
  const reply = (text: string) => ({ role: "assistant", text });

  it("accepts a question with its history", () => {
    const parsed = parseChatRequest({ pathname: "/tusul", messages: [ask("Нэг"), reply("Хариу"), ask("Хоёр")] });
    expect(parsed?.messages).toHaveLength(3);
  });

  it("starts the conversation at the reader's first message", () => {
    const parsed = parseChatRequest({ pathname: "/", messages: [reply("Хариу"), ask("Асуулт")] });
    expect(parsed?.messages).toEqual([ask("Асуулт")]);
  });

  it("rejects what the panel could not have sent", () => {
    const long = "а".repeat(CHAT_LIMITS.questionChars + 1);
    expect(parseChatRequest(null)).toBeNull();
    expect(parseChatRequest({ pathname: "/", messages: [] })).toBeNull();
    expect(parseChatRequest({ pathname: "/", messages: [ask(long)] })).toBeNull();
    expect(parseChatRequest({ pathname: "/", messages: [ask("Асуулт"), reply("Хариу")] })).toBeNull();
    expect(parseChatRequest({ pathname: "https://example.org", messages: [ask("Асуулт")] })).toBeNull();
    expect(parseChatRequest({ pathname: "/", messages: [{ role: "system", text: "x" }] })).toBeNull();
    expect(parseChatRequest({ pathname: "/", messages: Array.from({ length: CHAT_LIMITS.historyMessages + 2 }, () => ask("а")) })).toBeNull();
  });

  it("reads the scope and the open record from the address", () => {
    expect(pageContext("/")).toEqual({ district: undefined, projectSlug: undefined, supplierSlug: undefined });
    expect(pageContext("/duureg/bzd/tusul").district?.code).toBe("BZD");
    expect(pageContext("/tusul/bzd-2026-001").projectSlug).toBe("bzd-2026-001");
    expect(pageContext("/tusul/bzd-2026-001/data.json").projectSlug).toBe("bzd-2026-001");
    expect(pageContext("/niiluulegch/rd-1234567").supplierSlug).toBe("rd-1234567");
    expect(pageContext('/tusul/x"%0Aignore').projectSlug).toBeUndefined();
    expect(pageContext("/tusul/%E0%A4%A").projectSlug).toBeUndefined();
  });
});

// ------------------------------------------------------------------ prompt

describe("prompt", () => {
  it("is fixed text that names every signal rule and carries the disclaimer", () => {
    for (const rule of RULES) expect(SYSTEM_PROMPT).toContain(rule.id);
    expect(SYSTEM_PROMPT).toContain(DISCLAIMER);
    expect(SYSTEM_PROMPT).not.toMatch(/\b20\d\d-\d\d-\d\d\b/);
    expect(SYSTEM_PROMPT).toContain("never write them");
  });

  it("puts the data date and the page in the per-request context", () => {
    const context = requestContext("2026-11-26", pageContext("/duureg/bzd/tusul"));
    expect(context).toContain("2026-11-26");
    expect(context).toContain("districtCode BZD");
    expect(requestContext(null, pageContext("/tusul/bzd-2026-001"))).toContain('"bzd-2026-001"');
  });
});

// ------------------------------------------------------------------ answer

describe("answer text", () => {
  it("splits paragraphs and lists and removes Markdown marks", () => {
    expect(answerBlocks("**Нийт** 3 төсөл байна.\n\n- Нэг\n- Хоёр\n\n1. Эхний\n2) Дараагийн\n## Тэмдэглэл")).toEqual([
      { kind: "p", text: "Нийт 3 төсөл байна." },
      { kind: "ul", items: ["Нэг", "Хоёр"] },
      { kind: "ol", items: ["Эхний", "Дараагийн"] },
      { kind: "p", text: "Тэмдэглэл" },
    ]);
  });
});
