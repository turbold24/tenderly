import { describe, expect, it } from "vitest";
import { type SupplierBid, type SupplierContract, buildSuppliers } from "@/lib/data/suppliers";
import { SIGNAL_CONFIG } from "@/lib/signals/config";
import { describeSignal } from "@/lib/signals/messages";
import { type SupplierContractFact, evaluateSupplier, repeatWinner } from "@/lib/signals/supplier-rules";
import { similarKey, supplierIdentity } from "@/lib/suppliers";

const { repeatWinnerMinContracts: MIN_CONTRACTS, repeatWinnerMinProjects: MIN_PROJECTS, repeatWinnerSharePercent: SHARE } =
  SIGNAL_CONFIG;

// ---------------------------------------------------------------- builders

let seq = 0;

function contract(supplier: string, amountMnt: bigint, over: Partial<SupplierContractFact> = {}): SupplierContractFact {
  seq += 1;
  const identity = supplierIdentity({ supplierRegister: null, supplierName: supplier });
  return {
    projectId: `P-${seq}`,
    supplierKey: identity.key,
    similarKey: identity.similarKey,
    byName: identity.byName,
    registerByName: false,
    amountMnt,
    sourceDocumentId: `SRC-${seq}`,
    sourcePage: null,
    verificationStatus: "VERIFIED",
    ...over,
  };
}

const keyOf = (name: string) => supplierIdentity({ supplierRegister: null, supplierName: name }).key;

/** `count` contracts of 100 each, one per other supplier: enough rows to compute a share. */
function others(count: number, over: Partial<SupplierContractFact> = {}): SupplierContractFact[] {
  return Array.from({ length: count }, (_, i) => contract(`Other ${i}`, 100n, over));
}

// ----------------------------------------------------------------- identity

describe("supplier identity", () => {
  it("groups by register number when a row has one", () => {
    const a = supplierIdentity({ supplierRegister: "5012345", supplierName: "Альфа ХХК" });
    const b = supplierIdentity({ supplierRegister: "5012345", supplierName: "АЛЬФА" });
    expect(a.key).toBe(b.key);
    expect(a.slug).toBe("rd-5012345");
    expect(a.byName).toBe(false);
  });

  it("groups rows without a register by the spelling of the name, case and spacing aside", () => {
    const a = supplierIdentity({ supplierRegister: null, supplierName: "Сакод  импорт" });
    const b = supplierIdentity({ supplierRegister: "", supplierName: "сакод импорт " });
    expect(a.key).toBe(b.key);
    expect(a.slug).toBe(b.slug);
    expect(a.slug).toMatch(/^n-[0-9a-f]{12}$/);
    expect(a.byName).toBe(true);
  });

  it("never merges a register row with a name-only row, or names that differ by legal form", () => {
    const registered = supplierIdentity({ supplierRegister: "5012345", supplierName: "Булган Өндөр ХХК" });
    const named = supplierIdentity({ supplierRegister: null, supplierName: "Булган Өндөр ХХК" });
    const bare = supplierIdentity({ supplierRegister: null, supplierName: "Булган өндөр" });
    expect(new Set([registered.key, named.key, bare.key]).size).toBe(3);
    // ...but they are recognisable as look-alikes.
    expect(new Set([registered.similarKey, named.similarKey, bare.similarKey]).size).toBe(1);
    expect(similarKey("“Булган-Өндөр” ХХК.")).toBe("булган өндөр");
  });
});

// --------------------------------------------------------------------- rule

describe("repeat-winner", () => {
  it("fires when the supplier has contracts on enough projects and a large enough share", () => {
    const rows = [contract("Альфа", 100n), contract("Альфа", 100n), ...others(MIN_CONTRACTS)];
    const result = repeatWinner(keyOf("Альфа"), rows);
    expect(result.status).toBe("FIRED");
    expect(result.inputs).toMatchObject({
      projectCount: 2,
      contractCount: 2,
      amountMnt: "200",
      totalAmountMnt: String(200 + MIN_CONTRACTS * 100),
      totalContractCount: MIN_CONTRACTS + 2,
      identityByName: true,
    });
    expect(result.evidence.map((e) => e.table)).toEqual(["contracts", "contracts"]);
  });

  it("does not fire below the share threshold, and compares the share exactly", () => {
    // 2 × 100 of a total of 2001 is just under 10 %; of 2000 it is exactly 10 %.
    const under = [contract("Альфа", 100n), contract("Альфа", 100n), ...others(MIN_CONTRACTS, { amountMnt: 100n }), contract("Big", 801n)];
    expect(SHARE).toBe(10);
    expect(repeatWinner(keyOf("Альфа"), under).status).toBe("NOT_FIRED");
    const exact = [...under.slice(0, -1), contract("Big", 800n)];
    expect(repeatWinner(keyOf("Альфа"), exact).status).toBe("FIRED");
  });

  it("does not fire for a single project, however large the contract", () => {
    expect(MIN_PROJECTS).toBe(2);
    const rows = [contract("Альфа", 10_000n), ...others(MIN_CONTRACTS)];
    const result = repeatWinner(keyOf("Альфа"), rows);
    expect(result.status).toBe("NOT_FIRED");
    expect(result.inputs.projectCount).toBe(1);
  });

  it("counts projects, not contracts: two contracts on one project are one project", () => {
    const rows = [contract("Альфа", 500n, { projectId: "P-SAME" }), contract("Альфа", 500n, { projectId: "P-SAME" }), ...others(MIN_CONTRACTS)];
    expect(repeatWinner(keyOf("Альфа"), rows).status).toBe("NOT_FIRED");
  });

  it("is not computable while too few contracts are recorded", () => {
    const rows = [contract("Альфа", 100n), contract("Альфа", 100n), ...others(MIN_CONTRACTS - 3)];
    const result = repeatWinner(keyOf("Альфа"), rows);
    expect(result).toMatchObject({ status: "NOT_COMPUTABLE", reason: "too_few_contracts" });
  });

  it("is not computable for a supplier without a contract", () => {
    const result = repeatWinner(keyOf("Only bids"), others(MIN_CONTRACTS));
    expect(result).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
  });

  it("ignores REJECTED contracts, as a supplier's own and in the total", () => {
    const rejected = { verificationStatus: "REJECTED" } as const;
    const rows = [contract("Альфа", 100n), contract("Альфа", 100n, rejected), ...others(MIN_CONTRACTS)];
    const result = repeatWinner(keyOf("Альфа"), rows);
    expect(result.status).toBe("NOT_FIRED");
    expect(result.inputs).toMatchObject({ contractCount: 1, totalContractCount: MIN_CONTRACTS + 1 });
    // Rejected rows do not help reach the minimum either.
    const few = [contract("Альфа", 100n), contract("Альфа", 100n), ...others(MIN_CONTRACTS - 3), ...others(5, rejected)];
    expect(repeatWinner(keyOf("Альфа"), few).reason).toBe("too_few_contracts");
  });

  it("refuses to decide when look-alike names would turn NOT_FIRED into FIRED", () => {
    const rows = [contract("Булган Өндөр ХХК", 100n), contract("Булган өндөр", 100n), ...others(MIN_CONTRACTS)];
    const result = repeatWinner(keyOf("Булган Өндөр ХХК"), rows);
    expect(result).toMatchObject({ status: "NOT_COMPUTABLE", reason: "supplier_identity_ambiguous" });
    expect(result.inputs.similarNameContractCount).toBe(1);
  });

  it("stays NOT_FIRED when look-alike names would not change the result", () => {
    const rows = [contract("Булган Өндөр ХХК", 1n), contract("Булган өндөр", 1n), ...others(MIN_CONTRACTS)];
    expect(repeatWinner(keyOf("Булган Өндөр ХХК"), rows).status).toBe("NOT_FIRED");
  });

  it("flags a result that rests on UNVERIFIED contracts, with their sources", () => {
    const unverified = { verificationStatus: "UNVERIFIED" } as const;
    const rows = [contract("Альфа", 100n), contract("Альфа", 100n, { ...unverified, sourceDocumentId: "SRC-UNV" }), ...others(MIN_CONTRACTS)];
    const signal = evaluateSupplier(keyOf("Альфа"), rows);
    expect(signal).toMatchObject({ status: "FIRED", ruleId: "repeat-winner", category: "ATTENTION", basedOnUnverified: true });
    expect(signal.unverifiedSourceIds).toEqual(["SRC-UNV"]);
  });

  it("does not flag a result the VERIFIED contracts give on their own, nor a NOT_COMPUTABLE one", () => {
    const rows = [contract("Альфа", 100n), contract("Альфа", 100n), ...others(MIN_CONTRACTS)];
    expect(evaluateSupplier(keyOf("Альфа"), rows)).toMatchObject({ status: "FIRED", basedOnUnverified: false, unverifiedSourceIds: [] });
    const allUnverified = others(3, { verificationStatus: "UNVERIFIED" });
    expect(evaluateSupplier(allUnverified[0]!.supplierKey, allUnverified)).toMatchObject({
      status: "NOT_COMPUTABLE",
      basedOnUnverified: false,
    });
  });
});

// ------------------------------------------------------------------ wording

describe("repeat-winner wording", () => {
  it("shows both comparisons with their inputs and says what the share is a share of", () => {
    const rows = [contract("Альфа", 150_000_000n), contract("Альфа", 150_000_000n), ...others(MIN_CONTRACTS, { amountMnt: 100_000_000n })];
    const signal = evaluateSupplier(keyOf("Альфа"), rows);
    const text = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs: signal.inputs, reason: signal.reason });
    expect(text.title).not.toMatch(/зөрчил|луйвар|хууль бус/i);
    expect(text.lines[0]).toBe("Гэрээтэй төсөл: 2 ≥ 2");
    expect(text.lines[1]).toBe("300,000,000 ₮ / 1,300,000,000 ₮ = 23% ≥ 10%");
    expect(text.lines[2]).toContain(`${MIN_CONTRACTS + 2} гэрээний нийт дүн`);
    expect(text.lines[2]).toContain("дүүргийн бүх гэрээ биш");
    expect(text.lines[3]).toContain("нэрээр нэгтгэсэн");
  });

  it("says so when the register number was matched from the registry by name", () => {
    const registered = (over: Partial<SupplierContractFact>) => contract("Альфа", 150_000_000n, { supplierKey: "r:5012345", byName: false, ...over });
    const lines = (rows: SupplierContractFact[]) => {
      const signal = evaluateSupplier("r:5012345", [...rows, ...others(MIN_CONTRACTS, { amountMnt: 100_000_000n })]);
      return describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs: signal.inputs, reason: signal.reason }).lines;
    };
    const matched = lines([registered({ registerByName: true }), registered({ registerByName: true })]);
    expect(matched.some((line) => line.includes("нэрээр нь тулгаж авсан"))).toBe(true);
    expect(matched.some((line) => line.includes("нэрээр нэгтгэсэн"))).toBe(false);
    // A register the documents themselves give needs no such line.
    const stated = lines([registered({}), registered({})]);
    expect(stated.some((line) => line.includes("тулгаж"))).toBe(false);
  });

  it("gives the reason, and no formula, when it could not be computed", () => {
    const signal = evaluateSupplier(keyOf("Альфа"), [contract("Альфа", 1n)]);
    const text = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs: signal.inputs, reason: signal.reason });
    expect(text.lines).toEqual([]);
    expect(text.reason).toBe("Бүртгэгдсэн гэрээ цөөн тул эзлэх хувийг тооцоогүй.");
  });
});

// ----------------------------------------------------------------- grouping

describe("buildSuppliers", () => {
  const doc = (id: string) => ({ id, title: id, url: `https://example.org/${id}` }) as SupplierContract["sourceDocument"];
  const project = (n: number) => ({ id: `P-${n}`, slug: `p-${n}`, name: `Project ${n}` });
  const contractRow = (id: number, name: string, amountMnt: bigint, register: string | null = null, registerSource: string | null = null) =>
    ({
      registerSourceDocumentId: registerSource,
      registerSourceDocument: registerSource ? doc(registerSource) : null,
      id,
      projectId: `P-${id}`,
      project: project(id),
      tenderId: null,
      supplierRegister: register,
      supplierName: name,
      amountMnt,
      sourceDocumentId: `C-${id}`,
      sourcePage: null,
      sourceDocument: doc(`C-${id}`),
      verificationStatus: "UNVERIFIED",
    }) as unknown as SupplierContract;
  const bidRow = (id: number, name: string, isWinner = false, register: string | null = null, registerSource: string | null = null) =>
    ({
      id,
      tenderId: `T-${id}`,
      supplierRegister: register,
      registerSourceDocumentId: registerSource,
      registerSourceDocument: registerSource ? doc(registerSource) : null,
      supplierName: name,
      isWinner,
      sourceDocument: doc(`B-${id}`),
      tender: { id: `T-${id}`, tenderCode: null, verificationStatus: "VERIFIED", project: project(id) },
    }) as unknown as SupplierBid;

  it("joins a supplier's contracts and bids, sorted by contract amount", () => {
    const suppliers = buildSuppliers({
      contracts: [contractRow(1, "Сакод импорт", 1000n), contractRow(2, "сакод  импорт", 300n), contractRow(3, "Булган Өндөр ХХК", 4000n)],
      bids: [bidRow(1, "Сакод импорт", true), bidRow(4, "Булган өндөр"), bidRow(5, "Зөвхөн санал ХХК")],
    });
    expect(suppliers.map((s) => s.name)).toEqual(["Булган Өндөр ХХК", "Сакод импорт", "Булган өндөр", "Зөвхөн санал ХХК"]);

    const sakod = suppliers[1]!;
    expect(sakod.contracts).toHaveLength(2);
    expect(sakod.bids).toHaveLength(1);
    expect(sakod.projectCount).toBe(2);
    expect(sakod.contractAmountMnt).toBe(1300n);
    expect(sakod.names).toEqual(["Сакод импорт", "сакод импорт"]);
    expect(sakod.signal.status).toBe("NOT_COMPUTABLE"); // three contracts recorded

    // Look-alikes are listed for each other, never merged.
    expect(suppliers[0]!.similar.map((o) => o.name)).toEqual(["Булган өндөр"]);
    expect(suppliers[2]!.similar.map((o) => o.name)).toEqual(["Булган Өндөр ХХК"]);
    expect(suppliers[2]!.contracts).toHaveLength(0);
    expect(suppliers[3]!.signal.reason).toBe("no_contract");
    expect(suppliers.every((s) => !s.registerByName && s.registerSources.length === 0)).toBe(true);
  });

  it("merges spellings that share a register, and remembers when the register was matched by name", () => {
    const [supplier, ...rest] = buildSuppliers({
      contracts: [contractRow(1, "Булган Өндөр ХХК", 4000n, "6039502", "REG-1")],
      bids: [bidRow(1, "Булган өндөр", true, "6039502", "REG-1")],
    });
    expect(rest).toEqual([]);
    expect(supplier!.identity.slug).toBe("rd-6039502");
    expect(supplier!.identity.byName).toBe(false);
    expect(supplier!.names).toEqual(["Булган Өндөр ХХК", "Булган өндөр"]);
    expect(supplier!.registerByName).toBe(true);
    expect(supplier!.registerSources.map((d) => d.id)).toEqual(["REG-1"]);
    expect(supplier!.signal.inputs).toMatchObject({ identityByName: false, registerByName: true });
  });

  it("does not call a register name-matched once one row's own document gives it", () => {
    const [supplier] = buildSuppliers({
      contracts: [contractRow(1, "Альфа ХХК", 100n, "5012345"), contractRow(2, "Альфа", 100n, "5012345", "REG-2")],
      bids: [],
    });
    expect(supplier!.contracts).toHaveLength(2);
    expect(supplier!.registerByName).toBe(false);
    // The registry record is still listed as a source.
    expect(supplier!.registerSources.map((d) => d.id)).toEqual(["REG-2"]);
  });
});
