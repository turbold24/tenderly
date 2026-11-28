import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { parseIsoDate } from "@/lib/dates";
import { createPrismaClient } from "@/lib/db";
import { loadDataset } from "@/lib/import/load";
import { validateDatasetDir } from "@/lib/import/read";
import type { Dataset } from "@/lib/import/validate";
import { REPORTS } from "@/lib/labels";
import { REPORT_FIELDS, REPORT_LIMITS } from "@/lib/reports/form";
import { ISSUES, OTHER_ISSUE, getIssue, issueLabel, projectStage, suggestedIssues } from "@/lib/reports/issues";
import { reviewedReportCounts, reviewedReportsByProject, saveReport, senderDayKey } from "@/lib/reports/store";
import { parseReport } from "@/lib/reports/validate";
import { RULES } from "@/lib/signals/rules";
import { SAMPLE_DIR } from "./helpers";

describe("issue catalogue", () => {
  it("has unique keys, a label for each, and a starter sentence for all but «Бусад»", () => {
    expect(new Set(ISSUES.map((i) => i.key)).size).toBe(ISSUES.length);
    for (const issue of ISSUES) {
      expect(issue.label).not.toBe("");
      expect(issue.starter === "").toBe(issue.key === OTHER_ISSUE);
      expect(issue.starter.length).toBeLessThanOrEqual(REPORT_LIMITS.textChars);
    }
  });

  it("only names signals a project can have", () => {
    const ruleIds = new Set(RULES.map((r) => r.id));
    for (const id of ISSUES.flatMap((i) => i.signals)) expect(ruleIds, id).toContain(id);
  });

  it("shows a stored key that left the catalogue as it is", () => {
    expect(issueLabel("late")).toBe("Хугацаа хэтэрсэн");
    expect(issueLabel("gone")).toBe("gone");
  });
});

describe("project stage", () => {
  const contract = (handedOverAt: Date | null) => ({ handedOverAt });
  it("follows the money trail", () => {
    expect(projectStage({ tenders: [], contracts: [] })).toBe("budget");
    expect(projectStage({ tenders: [{}], contracts: [] })).toBe("tender");
    expect(projectStage({ tenders: [{}], contracts: [contract(null)] })).toBe("work");
    expect(projectStage({ tenders: [{}], contracts: [contract(new Date()), contract(null)] })).toBe("work");
    expect(projectStage({ tenders: [], contracts: [contract(new Date())] })).toBe("done");
  });
});

describe("suggested issues", () => {
  const keys = (stage: Parameters<typeof suggestedIssues>[0]["stage"], fired: string[] = []) =>
    suggestedIssues({ stage, firedRuleIds: fired }).map((i) => i.key);

  it("always offers the whole catalogue, with «Бусад» last and never suggested", () => {
    for (const stage of ["budget", "tender", "work", "done"] as const) {
      const offered = suggestedIssues({ stage, firedRuleIds: ["possibly-overdue", "single-bidder"] });
      expect(offered.map((i) => i.key).sort()).toEqual(ISSUES.map((i) => i.key).sort());
      expect(offered.at(-1)).toMatchObject({ key: OTHER_ISSUE, suggested: false });
    }
  });

  it("puts what fits the stage first", () => {
    expect(keys("budget")[0]).toBe("cost");
    expect(keys("tender").slice(0, 2)).toEqual(["unfair-tender", "cost"]);
    expect(keys("work").slice(0, 4)).toEqual(["not-started", "late", "quality", "safety"]);
    expect(keys("done").slice(0, 2)).toEqual(["quality", "unusable"]);
  });

  it("puts what a fired signal points at before the stage's own", () => {
    expect(keys("work", ["possibly-overdue"])[0]).toBe("late");
    expect(keys("work", ["single-bidder"]).slice(0, 2)).toEqual(["unfair-tender", "not-started"]);
    // A signal and the stage together outrank either alone.
    expect(keys("tender", ["contract-above-tender-budget", "single-bidder"]).slice(0, 2)).toEqual(["unfair-tender", "cost"]);
  });

  it("marks only the promoted ones as suggested", () => {
    const offered = suggestedIssues({ stage: "done", firedRuleIds: [] });
    expect(offered.filter((i) => i.suggested).map((i) => i.key)).toEqual(["quality", "unusable"]);
    // Never more than three, however many the project promotes.
    const many = suggestedIssues({ stage: "work", firedRuleIds: ["possibly-overdue", "single-bidder", "funding-above-contract"] });
    expect(many.filter((i) => i.suggested).map((i) => i.key)).toEqual(["late", "unfair-tender", "cost"]);
  });
});

describe("report validation", () => {
  const NOW = 1_800_000_000_000;
  const form = (fields: Partial<Record<keyof typeof REPORT_FIELDS, string>> = {}) => {
    const data = new FormData();
    const values = { projectId: "BZD-2026-001", issue: "late", text: "", openedAt: String(NOW - 10_000), trap: "", ...fields };
    for (const [name, value] of Object.entries(values)) data.set(REPORT_FIELDS[name as keyof typeof REPORT_FIELDS], value);
    return data;
  };

  it("accepts a picked issue with no words of the reader's own", () => {
    expect(parseReport(form(), NOW)).toEqual({ ok: true, report: { projectId: "BZD-2026-001", issue: "late", text: null } });
    const starter = getIssue("late")!.starter;
    expect(parseReport(form({ text: `  ${starter}\n` }), NOW)).toMatchObject({ ok: true, report: { text: null } });
  });

  it("keeps what the reader wrote, trimmed", () => {
    expect(parseReport(form({ text: " 3-р сараас хойш зогссон.\r\nХашаа нь унасан. " }), NOW)).toMatchObject({
      ok: true,
      report: { text: "3-р сараас хойш зогссон.\nХашаа нь унасан." },
    });
  });

  it("refuses an unknown issue, too long a text, and «Бусад» without an explanation", () => {
    expect(parseReport(form({ issue: "" }), NOW)).toEqual({ ok: false, reason: "issue" });
    expect(parseReport(form({ issue: "nope" }), NOW)).toEqual({ ok: false, reason: "issue" });
    expect(parseReport(form({ text: "а".repeat(REPORT_LIMITS.textChars + 1) }), NOW)).toEqual({ ok: false, reason: "text-long" });
    expect(parseReport(form({ issue: OTHER_ISSUE, text: "товч" }), NOW)).toEqual({ ok: false, reason: "text-required" });
    expect(parseReport(form({ issue: OTHER_ISSUE, text: "Гэрэлтүүлэг асахгүй байна." }), NOW)).toMatchObject({ ok: true });
  });

  it("treats a filled trap field or an instant send as automated", () => {
    expect(parseReport(form({ trap: "https://spam.example" }), NOW)).toEqual({ ok: false, reason: "bot" });
    expect(parseReport(form({ openedAt: String(NOW - 500) }), NOW)).toEqual({ ok: false, reason: "bot" });
    expect(parseReport(form({ openedAt: String(NOW + 60_000) }), NOW)).toEqual({ ok: false, reason: "bot" });
  });

  it("refuses a form with no opening time, a stale one, or no project", () => {
    expect(parseReport(form({ openedAt: "" }), NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(parseReport(form({ openedAt: "abc" }), NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(parseReport(form({ openedAt: String(NOW - REPORT_LIMITS.maxFillMs - 1) }), NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(parseReport(form({ projectId: "" }), NOW)).toEqual({ ok: false, reason: "invalid" });
    expect(parseReport(new FormData(), NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("has a message for every way a report can be refused", () => {
    for (const reason of ["issue", "text-required", "text-long", "invalid", "limit", "failed"] as const) {
      expect(REPORTS.errors[reason]).toBeTruthy();
    }
  });
});

describe("sender key", () => {
  const day = new Date("2026-11-28T10:00:00Z");
  it("is the same within a day and different across senders, days and keys", () => {
    const key = senderDayKey("203.0.113.7", day, "secret");
    expect(key).toBe(senderDayKey("203.0.113.7", new Date("2026-11-28T23:59:00Z"), "secret"));
    expect(key).not.toBe(senderDayKey("203.0.113.8", day, "secret"));
    expect(key).not.toBe(senderDayKey("203.0.113.7", new Date("2026-11-29T00:00:00Z"), "secret"));
    expect(key).not.toBe(senderDayKey("203.0.113.7", day, "other"));
    expect(key).not.toContain("203.0.113.7");
  });
});

const testUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testUrl)("reports in PostgreSQL", () => {
  let prisma: PrismaClient;
  let sample: Dataset;
  const asOf = parseIsoDate("2026-11-14")!;
  const report = (issue: string, projectId = "SAMPLE-P001", text: string | null = null) => ({ projectId, issue, text });

  beforeAll(async () => {
    prisma = createPrismaClient(testUrl);
    const result = await validateDatasetDir(SAMPLE_DIR);
    if (!result.ok) throw new Error("sample data is invalid");
    sample = result.dataset;
  });

  afterAll(async () => {
    await prisma?.citizenReport.deleteMany();
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await prisma.citizenReport.deleteMany();
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
  });

  it("stores a report as NEW and refuses a project that does not exist", async () => {
    expect(await saveReport(prisma, report("late", "SAMPLE-P001", "Хашаа нь унасан."), "a")).toBe("saved");
    expect(await saveReport(prisma, report("late", "NO-SUCH"), "a")).toBe("no-project");
    expect(await prisma.citizenReport.findMany()).toMatchObject([
      { projectId: "SAMPLE-P001", issue: "late", text: "Хашаа нь унасан.", status: "NEW", senderDay: "a" },
    ]);
  });

  it("stores the same sender's same issue for a project once a day", async () => {
    expect(await saveReport(prisma, report("late"), "a")).toBe("saved");
    expect(await saveReport(prisma, report("late"), "a")).toBe("duplicate");
    expect(await saveReport(prisma, report("late"), "b")).toBe("saved");
    expect(await prisma.citizenReport.count()).toBe(2);
  });

  it("caps what one sender can send in a day, and nobody else", async () => {
    const issues = ISSUES.map((i) => i.key);
    for (const issue of issues.slice(0, REPORT_LIMITS.perSenderPerDay)) expect(await saveReport(prisma, report(issue), "a")).toBe("saved");
    expect(await saveReport(prisma, report(issues[REPORT_LIMITS.perSenderPerDay]!), "a")).toBe("limit");
    expect(await saveReport(prisma, report("late", "SAMPLE-P002"), "b")).toBe("saved");
  });

  it("counts only reviewed reports, per issue, the most reported first", async () => {
    for (const [sender, issue] of [["a", "late"], ["b", "late"], ["c", "quality"], ["d", "cost"], ["e", "safety"]] as const) {
      await saveReport(prisma, report(issue), sender);
    }
    await saveReport(prisma, report("late", "SAMPLE-P002"), "a");
    expect(await reviewedReportCounts(prisma, "SAMPLE-P001")).toEqual([]);

    await prisma.citizenReport.updateMany({ where: { issue: { in: ["late", "quality"] } }, data: { status: "REVIEWED" } });
    await prisma.citizenReport.updateMany({ where: { issue: "cost" }, data: { status: "REJECTED" } });
    expect(await reviewedReportCounts(prisma, "SAMPLE-P001")).toEqual([
      { issue: "late", label: "Хугацаа хэтэрсэн", count: 2 },
      { issue: "quality", label: "Чанар муу", count: 1 },
    ]);
  });

  it("lists every project with reviewed reports, the most reported first", async () => {
    await saveReport(prisma, report("late"), "a");
    await saveReport(prisma, report("late", "SAMPLE-P002"), "a");
    await saveReport(prisma, report("late", "SAMPLE-P002"), "b");
    await saveReport(prisma, report("quality", "SAMPLE-P002"), "c");
    await saveReport(prisma, report("cost", "SAMPLE-P003"), "d");
    expect(await reviewedReportsByProject(prisma)).toEqual([]);

    await prisma.citizenReport.updateMany({ where: { projectId: { not: "SAMPLE-P003" } }, data: { status: "REVIEWED" } });
    // A reviewed report whose project has since left the site is not listed.
    await prisma.citizenReport.create({ data: { projectId: "GONE-P001", issue: "late", status: "REVIEWED", senderDay: "e" } });

    const rows = await reviewedReportsByProject(prisma);
    expect(rows.map((r) => [r.project.id, r.total])).toEqual([["SAMPLE-P002", 3], ["SAMPLE-P001", 1]]);
    expect(rows[0]).toMatchObject({
      project: { slug: "sample-p002", districtCode: "BZD" },
      counts: [
        { issue: "late", label: "Хугацаа хэтэрсэн", count: 2 },
        { issue: "quality", label: "Чанар муу", count: 1 },
      ],
    });
  });

  it("survives an import, which replaces every project", async () => {
    await saveReport(prisma, report("late", "SAMPLE-P001", "Хашаа нь унасан."), "a");
    await prisma.citizenReport.updateMany({ data: { status: "REVIEWED" } });
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    expect(await prisma.citizenReport.count()).toBe(1);
    expect(await reviewedReportCounts(prisma, "SAMPLE-P001")).toEqual([{ issue: "late", label: "Хугацаа хэтэрсэн", count: 1 }]);
  });
});
