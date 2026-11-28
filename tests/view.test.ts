import { describe, expect, it } from "vitest";
import { parseIsoDate } from "@/lib/dates";
import { formatMnt, formatMntCompact, formatMntCompactParts, formatMntText, formatPercent } from "@/lib/format";
import { fundingAmounts, parseFundingNote } from "@/lib/funding";
import { STEP_LABELS } from "@/lib/labels";
import { computeSignals } from "@/lib/signals/engine";
import { describeSignal, signalSourceIds } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { STEPS, stepState } from "@/lib/steps";
import { validateDataset } from "@/lib/import/validate";
import { sampleRaw } from "./helpers";

describe("formatting", () => {
  it("formats tugrik with thousands separators", () => {
    expect(formatMnt(298_000_000n)).toBe("298,000,000 ₮");
    expect(formatMnt(0n)).toBe("0 ₮");
    expect(formatMnt(4_246_070_930n)).toBe("4,246,070,930 ₮");
    expect(formatMntText("300000000")).toBe("300,000,000 ₮");
  });

  it("shortens list amounts to тэрбум and сая, dropping trailing zeros", () => {
    expect(formatMntCompact(1_060_199_714n)).toBe("1.06 тэрбум ₮");
    expect(formatMntCompact(363_850_142n)).toBe("363.9 сая ₮");
    expect(formatMntCompact(2_000_000_000n)).toBe("2 тэрбум ₮");
    expect(formatMntCompact(51_045_100n)).toBe("51 сая ₮");
    expect(formatMntCompact(999_990_000n)).toBe("1 тэрбум ₮");
    expect(formatMntCompact(850_000n)).toBe("850,000 ₮");
  });

  it("moves to их наяд from a thousand тэрбум, so the figure stays short", () => {
    expect(formatMntCompact(82_250_000_000n)).toBe("82.25 тэрбум ₮");
    expect(formatMntCompact(999_000_000_000n)).toBe("999 тэрбум ₮");
    expect(formatMntCompact(999_999_000_000n)).toBe("1 их наяд ₮");
    expect(formatMntCompact(1_240_000_000_000n)).toBe("1.24 их наяд ₮");
  });

  it("splits the compact form into a figure and its unit", () => {
    expect(formatMntCompactParts(82_250_000_000n)).toEqual({ figure: "82.25", unit: "тэрбум ₮" });
    expect(formatMntCompactParts(1_240_000_000_000n)).toEqual({ figure: "1.24", unit: "их наяд ₮" });
    expect(formatMntCompactParts(850_000n)).toEqual({ figure: "850,000", unit: "₮" });
  });

  it("formats percents without spurious decimals", () => {
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(93.8)).toBe("93.8%");
  });
});

describe("timeline steps", () => {
  it("names the fourth step after financing, never progress", () => {
    expect(STEP_LABELS.funding).toBe("Санхүүжилтийн гүйцэтгэл");
    expect(Object.values(STEP_LABELS)).not.toContain("Явц");
  });

  it("always lists the four steps in money-trail order", () => {
    expect(STEPS.map((s) => STEP_LABELS[s.key])).toEqual(["Төсөв", "Тендер", "Гэрээ", "Санхүүжилтийн гүйцэтгэл"]);
  });

  it("has data when rows are shown, else says what the search recorded", () => {
    expect(stepState(2, "NOT_SEARCHED")).toBe("FOUND");
    expect(stepState(1, null)).toBe("FOUND");
    expect(stepState(0, "SEARCHED_NOT_FOUND")).toBe("SEARCHED_NOT_FOUND");
    expect(stepState(0, "NOT_SEARCHED")).toBe("NOT_SEARCHED");
    // Nothing recorded about a search: the step card says "Мэдээлэл алга".
    expect(stepState(0, null)).toBeNull();
    expect(stepState(0, "FOUND")).toBeNull();
  });
});

describe("financing report amounts", () => {
  const note = (budget: string, paid: string) =>
    `Санхүүжилтийн гүйцэтгэл (биет явц биш): 2026 оны 10-р сарын эцэст тухайн жилийн төсөв ${budget}₮-өөс ${paid}₮ олгогдсон.`;

  it("reads the paid amount and the year's budget from the Shilen Dans note", () => {
    expect(parseFundingNote(note("51,045,100", "47,860,521"), 93.8)).toEqual({
      year: 2026,
      yearBudgetMnt: 51_045_100n,
      paidMnt: 47_860_521n,
    });
    expect(parseFundingNote(note("43,306,672", "43,306,672"), 100)?.paidMnt).toBe(43_306_672n);
    expect(parseFundingNote(note("1,000", "0"), 0)?.paidMnt).toBe(0n);
  });

  it("prefers the typed columns and falls back to the note", () => {
    const row = {
      reportDate: new Date("2026-10-31"),
      percent: 93.8,
      note: note("51,045,100", "47,860,521"),
      paidAmountMnt: null as bigint | null,
      yearBudgetAmountMnt: null as bigint | null,
    };
    // Blank columns: the note is still read, and says so.
    expect(fundingAmounts(row)).toEqual({ year: 2026, yearBudgetMnt: 51_045_100n, paidMnt: 47_860_521n, source: "note" });
    // Filled in: the columns win, and the note is not consulted at all.
    expect(fundingAmounts({ ...row, paidAmountMnt: 10n, yearBudgetAmountMnt: 20n })).toEqual({
      year: 2026,
      yearBudgetMnt: 20n,
      paidMnt: 10n,
      source: "columns",
    });
    // Half-filled, or a zero denominator, is not enough to use them.
    expect(fundingAmounts({ ...row, paidAmountMnt: 10n })?.source).toBe("note");
    expect(fundingAmounts({ ...row, paidAmountMnt: 10n, yearBudgetAmountMnt: 0n })?.source).toBe("note");
    expect(fundingAmounts({ ...row, note: null })).toBeNull();
  });

  it("reads nothing from any other wording, so the page shows the note as written", () => {
    expect(parseFundingNote(null, 80)).toBeNull();
    expect(parseFundingNote("ЖИШЭЭ: ажлын явц 80 хувь", 80)).toBeNull();
    expect(parseFundingNote(`${note("51,045,100", "47,860,521")} Нэмэлт тайлбар.`, 93.8)).toBeNull();
    expect(parseFundingNote(note("51045100", "47860521"), 93.8)).toBeNull();
  });

  it("reads nothing when the amounts disagree with the stored percent", () => {
    expect(parseFundingNote(note("51,045,100", "47,860,521"), 39.8)).toBeNull();
    expect(parseFundingNote(note("0", "0"), 0)).toBeNull();
  });
});

describe("signal wording", () => {
  async function sampleSignals() {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample is invalid");
    const signals = computeSignals(result.dataset, parseIsoDate("2026-11-14")!);
    return (projectId: string, ruleId: string) => {
      const s = signals.find((x) => x.projectId === projectId && x.ruleId === ruleId)!;
      return describeSignal({ ruleId: s.ruleId, status: s.status, inputs: { ...s.inputs, reason: s.reason } as Json });
    };
  }

  it("shows the formula with the actual inputs", async () => {
    const text = await sampleSignals();
    expect(text("SAMPLE-P001", "weak-competition-near-budget")).toEqual({
      title: "Ганц хүчинтэй санал, гэрээний дүн тендерийн төсөвт ойр",
      lines: ["298,000,000 ₮ / 300,000,000 ₮ = 99.3% ≥ 98% (хүчинтэй санал: 1)"],
      reason: null,
    });
    expect(text("SAMPLE-P003", "progress-stale").lines).toEqual([
      "Сүүлийн тайлангийн огноо: 2026-10-31",
      "Босго огноо: 2026-08-16 (90 хоногийн өмнө)",
    ]);
    expect(text("SAMPLE-P002", "tender-unverified").lines).toEqual(["Төсөвт тусгагдсан мөр: 4", "Энэ төсөлд хамаарах тендер олдоогүй"]);
    expect(text("SAMPLE-P001", "tender-unverified").lines).toEqual(["Эх баримтаар шалгасан тендер: SAMPLE-T001"]);
    expect(text("SAMPLE-P001", "possibly-overdue").lines).toEqual(["Хүлээлгэн өгсөн огноо: 2026-10-28"]);
  });

  it("cites every source a signal rests on, supporting financing reports included", () => {
    const inputs: Json = {
      evidence: [
        { table: "contracts", ref: "T-007", sourceDocumentId: "SRC-203", sourcePage: null, verificationStatus: "UNVERIFIED" },
        { table: "contracts", ref: "T-008", sourceDocumentId: "SRC-203", sourcePage: null, verificationStatus: "UNVERIFIED" },
      ],
      contracts: [{ fundingReportsAfterEnd: [{ reportDate: "2026-10-31", sourceDocumentId: "SRC-472" }] }],
    };
    expect(signalSourceIds(inputs)).toEqual(["SRC-203", "SRC-472"]);
    expect(signalSourceIds({})).toEqual([]);
  });

  it("gives a reason for every NOT_COMPUTABLE result", async () => {
    const text = await sampleSignals();
    expect(text("SAMPLE-P003", "weak-competition-near-budget")).toMatchObject({
      lines: [],
      reason: "Саналын жагсаалт бүрэн биш, эсвэл бүрэн эсэх нь тодорхойгүй.",
    });
    expect(text("SAMPLE-P002", "progress-stale").reason).toBe("Гэрээ байхгүй.");
    expect(text("SAMPLE-P002", "weak-competition-near-budget").reason).toBe("Тендер байхгүй.");
  });

  it("never words a signal as a finding of wrongdoing, lateness or unfinished work", async () => {
    const text = await sampleSignals();
    for (const p of ["SAMPLE-P001", "SAMPLE-P002", "SAMPLE-P003"]) {
      for (const r of ["tender-unverified", "progress-stale", "weak-competition-near-budget", "possibly-overdue"]) {
        const t = text(p, r);
        for (const line of [t.title, ...t.lines, t.reason ?? ""]) {
          expect(line).not.toMatch(/хоцор|хоцрогд|хэтэр|дуусаагүй|гүйцээгүй|зөрчил гарсан|авлига|луйвар|дууссан%/i);
        }
      }
    }
  });
});
