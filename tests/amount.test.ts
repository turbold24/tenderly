import { describe, expect, it } from "vitest";
import { normalizeAmount } from "@/lib/import/amount";

function mnt(text: string, unit: "MNT" | "THOUSAND_MNT" | "MILLION_MNT"): bigint {
  const result = normalizeAmount(text, unit);
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

function reason(text: string, unit: "MNT" | "THOUSAND_MNT" | "MILLION_MNT" = "MNT"): string {
  const result = normalizeAmount(text, unit);
  if (result.ok) throw new Error(`expected "${text}" to be rejected`);
  return result.reason;
}

describe("normalizeAmount: unit normalization", () => {
  it("converts each unit to MNT", () => {
    expect(mnt("298000000", "MNT")).toBe(298_000_000n);
    expect(mnt("300000", "THOUSAND_MNT")).toBe(300_000_000n);
    expect(mnt("280", "MILLION_MNT")).toBe(280_000_000n);
  });

  it("accepts comma and space thousands separators", () => {
    expect(mnt("1,250,000", "MNT")).toBe(1_250_000n);
    expect(mnt("1 250 000", "MNT")).toBe(1_250_000n);
    expect(mnt("300,000.0", "THOUSAND_MNT")).toBe(300_000_000n);
  });

  it("applies decimals exactly, without floating point", () => {
    expect(mnt("158.5", "MILLION_MNT")).toBe(158_500_000n);
    expect(mnt("125,430.5", "THOUSAND_MNT")).toBe(125_430_500n);
    expect(mnt("0.000001", "MILLION_MNT")).toBe(1n);
    // 0.1 + 0.2 style float errors would show up here
    expect(mnt("9007199254.740993", "MILLION_MNT")).toBe(9_007_199_254_740_993n);
  });

  it("handles amounts above Number.MAX_SAFE_INTEGER", () => {
    expect(mnt("123,456,789,012,345,678", "MNT")).toBe(123_456_789_012_345_678n);
  });

  it("rounds up to 2 decimals of tugrik (möngö) half-up to a whole tugrik", () => {
    expect(mnt("1234.49", "MNT")).toBe(1234n);
    expect(mnt("1234.5", "MNT")).toBe(1235n);
    expect(mnt("125,430.12345", "THOUSAND_MNT")).toBe(125_430_123n);
    expect(mnt("1.500", "MNT")).toBe(2n); // trailing zeros don't count as precision
  });

  it("rejects more precision than a tugrik amount can have", () => {
    expect(reason("1.005", "MNT")).toMatch(/too many decimal places/);
    // 1.000000005 million = 1,000,000.005 MNT: three decimals of tugrik
    expect(reason("1.000000005", "MILLION_MNT")).toMatch(/too many decimal places/);
    expect(mnt("1.0000005", "MILLION_MNT")).toBe(1_000_001n); // .5 tugrik rounds up
  });

  it("rejects a comma used as the decimal separator", () => {
    expect(reason("1250,5")).toMatch(/use a dot for decimals/);
  });

  it("rejects malformed numbers", () => {
    expect(reason("1.250.000")).toMatch(/must be a number/);
    expect(reason("12,50,000")).toMatch(/must be a number/);
    expect(reason("abc")).toMatch(/must be a number/);
    expect(reason("1e6")).toMatch(/must be a number/);
  });

  it("rejects currency words and symbols in the amount cell", () => {
    expect(reason("280 сая")).toMatch(/choose the unit in the unit column/);
    expect(reason("₮298,000,000")).toMatch(/choose the unit in the unit column/);
  });

  it("rejects negatives and blanks", () => {
    expect(reason("-5")).toMatch(/negative/);
    expect(reason("")).toMatch(/required/);
  });
});
