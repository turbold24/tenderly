import { describe, expect, it } from "vitest";
import type { BudgetLineInput } from "@/lib/budget/effective";
import { shareFacts } from "@/lib/share";

const line = (over: Partial<BudgetLineInput> = {}): BudgetLineInput => ({
  kind: "APPROVED",
  amountScope: "TOTAL_COST",
  budgetLevel: "DISTRICT",
  amountMnt: 1_060_199_714n,
  decidedAt: new Date("2025-12-05"),
  verificationStatus: "VERIFIED",
  ...over,
});

describe("shareFacts", () => {
  it("gives the one total cost, shortened, and counts the steps with data", () => {
    const facts = shareFacts([line()], ["FOUND", "FOUND", "SEARCHED_NOT_FOUND", null]);
    expect(facts).toMatchObject({ budget: "1.06 тэрбум ₮", budgetIsAmount: true, found: 2, total: 4 });
    expect(facts.description).toBe("Нийт төсөвт өртөг: 1.06 тэрбум ₮. Мөнгөний мөр: 2 / 4 шатны баримт олдсон.");
  });

  it("never adds the totals of several budget levels together", () => {
    const facts = shareFacts([line(), line({ budgetLevel: "CAPITAL", amountMnt: 500_000_000n })], ["FOUND", null, null, null]);
    expect(facts).toMatchObject({ budget: "2 түвшний төсөв", budgetIsAmount: false });
  });

  it("says the amount is unknown when there is no total cost, it is unresolved, or it is rejected", () => {
    const unknown = { budget: "дүн тодорхойгүй", budgetIsAmount: false };
    expect(shareFacts([], [null, null, null, null])).toMatchObject({ ...unknown, found: 0 });
    expect(shareFacts([line({ amountScope: "YEAR_ALLOCATION" })], ["FOUND"])).toMatchObject(unknown);
    expect(shareFacts([line(), line({ amountMnt: 2n })], ["FOUND"])).toMatchObject(unknown);
    expect(shareFacts([line({ verificationStatus: "REJECTED" })], ["FOUND"])).toMatchObject(unknown);
  });
});
