import { describe, expect, it } from "vitest";
import { DISCLAIMER } from "@/lib/labels";
import { INQUIRY_ADDRESSEE, INQUIRY_REQUESTS, INQUIRY_SENDER, type InquiryInput, buildInquiry } from "@/lib/signals/inquiry";
import { RULE_TITLES } from "@/lib/signals/messages";
import { RULES } from "@/lib/signals/rules";
import { REPEAT_WINNER } from "@/lib/signals/supplier-rules";

const base: InquiryInput = {
  subject: { kind: "project", name: "Цэцэрлэгийн өргөтгөл", id: "BZD-2026-001" },
  ruleId: "weak-competition-near-budget",
  title: RULE_TITLES["weak-competition-near-budget"]!,
  lines: ["298,000,000 ₮ / 300,000,000 ₮ = 99.3% ≥ 98% (хүчинтэй санал: 1)"],
  sources: [{ title: "Тендерийн мэдээлэл", url: "https://example.org/t" }],
  asOf: "2026-11-15",
};

describe("inquiry text", () => {
  it("names the project, quotes the signal with its inputs, lists what is asked and the sources", () => {
    const text = buildInquiry(base);
    expect(text.startsWith(`${INQUIRY_ADDRESSEE}-д\n\nМэдээлэл хүсэх тухай`)).toBe(true);
    expect(text).toContain("«Цэцэрлэгийн өргөтгөл» (BZD-2026-001) төслийн талаар");
    expect(text).toContain(`Ажиглалт: ${base.title}\n- ${base.lines[0]}`);
    expect(text).toContain("1. Тендерт оролцсон бүх оролцогчийн жагсаалт\n2. Үнэлгээний хорооны дүгнэлт");
    expect(text).toContain("- Тендерийн мэдээлэл: https://example.org/t");
    expect(text).toContain("Өгөгдлийн огноо: 2026-11-15.");
    expect(text.endsWith(`Хүндэтгэсэн,\n${INQUIRY_SENDER}`)).toBe(true);
  });

  it("carries the disclaimer and never accuses", () => {
    const text = buildInquiry(base);
    expect(text).toContain(DISCLAIMER);
    expect(text).toContain("хэн нэгнийг буруутгаагүй");
    expect(text).not.toMatch(/зөрчил гаргасан|хууль бус|луйвар|авлига/i);
  });

  it("words a supplier's signal around its contracts", () => {
    const text = buildInquiry({ ...base, subject: { kind: "supplier", name: "Сакод импорт", id: null }, ruleId: "repeat-winner" });
    expect(text).toContain("«Сакод импорт» нийлүүлэгчтэй байгуулсан гэрээнүүдийн талаар");
    expect(text).toContain("1. Эдгээр гэрээний тендерийн үнэлгээний дүгнэлт");
  });

  it("leaves out the source list and the data date when there is none", () => {
    const text = buildInquiry({ ...base, sources: [], asOf: null });
    expect(text).not.toContain("Ашигласан эх сурвалж");
    expect(text).not.toContain("Өгөгдлийн огноо");
  });

  it("has its own request for every rule", () => {
    for (const id of [...RULES.map((r) => r.id), REPEAT_WINNER.id]) {
      expect(INQUIRY_REQUESTS[id], id).toBeDefined();
      expect(INQUIRY_REQUESTS[id]!.length, id).toBeGreaterThan(0);
    }
  });
});
