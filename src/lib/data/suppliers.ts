/**
 * Suppliers, built from the contract and bid rows (queries.ts). Pure: no
 * database access here, so the grouping and the repeat-winner signal can be
 * tested on plain rows.
 */
import { evaluateSupplier, type SupplierContractFact, type SupplierSignal } from "@/lib/signals/supplier-rules";
import { type SupplierIdentity, supplierIdentity } from "@/lib/suppliers";
import type { SourceDocumentData, SupplierRows } from "./queries";

export type SupplierContract = SupplierRows["contracts"][number];
export type SupplierBid = SupplierRows["bids"][number];

export type Supplier = {
  identity: SupplierIdentity;
  /** The spelling used most often; the first one seen when tied. */
  name: string;
  /** Every spelling in the rows, most used first. */
  names: string[];
  /**
   * True when the supplier has a register number and none of its rows' own
   * documents give it: every row took it from another document (a state-registry
   * record), joined by the supplier's name. The pages say so.
   */
  registerByName: boolean;
  /** The documents the register number was taken from, when not the rows' own. */
  registerSources: SourceDocumentData[];
  contracts: SupplierContract[];
  bids: SupplierBid[];
  projectCount: number;
  contractAmountMnt: bigint;
  signal: SupplierSignal;
  /** Other suppliers whose name differs only by legal form or punctuation. */
  similar: { slug: string; name: string; contractCount: number; bidCount: number }[];
};

export function buildSuppliers(rows: SupplierRows): Supplier[] {
  type Draft = { identity: SupplierIdentity; spellings: Map<string, number>; contracts: SupplierContract[]; bids: SupplierBid[] };
  const drafts = new Map<string, Draft>();
  const draftFor = (row: { supplierRegister: string | null; supplierName: string }) => {
    const identity = supplierIdentity(row);
    let draft = drafts.get(identity.key);
    if (!draft) {
      draft = { identity, spellings: new Map(), contracts: [], bids: [] };
      drafts.set(identity.key, draft);
    }
    const name = row.supplierName.replace(/\s+/g, " ").trim();
    draft.spellings.set(name, (draft.spellings.get(name) ?? 0) + 1);
    return draft;
  };
  // Contracts first, so a supplier's shown name prefers its contract spelling when tied.
  for (const c of rows.contracts) draftFor(c).contracts.push(c);
  for (const b of rows.bids) draftFor(b).bids.push(b);

  // A register is "by name" only while no row's own document gives it.
  const registerByNameOf = new Map(
    [...drafts.values()].map((d) => {
      const withRegister = [...d.contracts, ...d.bids].filter((row) => row.supplierRegister);
      return [d.identity.key, withRegister.length > 0 && withRegister.every((row) => Boolean(row.registerSourceDocument))] as const;
    }),
  );

  const facts: SupplierContractFact[] = rows.contracts.map((c) => {
    const identity = supplierIdentity(c);
    return {
      projectId: c.projectId,
      supplierKey: identity.key,
      similarKey: identity.similarKey,
      byName: identity.byName,
      registerByName: registerByNameOf.get(identity.key) ?? false,
      amountMnt: c.amountMnt,
      sourceDocumentId: c.sourceDocumentId,
      sourcePage: c.sourcePage,
      verificationStatus: c.verificationStatus,
    };
  });

  const named = [...drafts.values()].map((d) => {
    // Map order is insertion order and sort is stable: ties keep the first spelling seen.
    const names = [...d.spellings.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
    return { ...d, names, name: names[0]! };
  });

  return named
    .map((d): Supplier => ({
      identity: d.identity,
      name: d.name,
      names: d.names,
      registerByName: registerByNameOf.get(d.identity.key) ?? false,
      registerSources: [
        ...new Map(
          [...d.contracts, ...d.bids].flatMap((row) => (row.registerSourceDocument ? [[row.registerSourceDocument.id, row.registerSourceDocument] as const] : [])),
        ).values(),
      ],
      contracts: d.contracts,
      bids: d.bids,
      projectCount: new Set(d.contracts.map((c) => c.projectId)).size,
      contractAmountMnt: d.contracts.reduce((sum, c) => sum + c.amountMnt, 0n),
      signal: evaluateSupplier(d.identity.key, facts),
      similar: named
        .filter((o) => o.identity.key !== d.identity.key && o.identity.similarKey !== "" && o.identity.similarKey === d.identity.similarKey)
        .map((o) => ({ slug: o.identity.slug, name: o.name, contractCount: o.contracts.length, bidCount: o.bids.length })),
    }))
    .sort(
      (a, b) =>
        (a.contractAmountMnt === b.contractAmountMnt ? 0 : a.contractAmountMnt > b.contractAmountMnt ? -1 : 1) ||
        a.name.localeCompare(b.name, "mn"),
    );
}

/** Every source document the supplier's rows cite, keyed by id. */
export function supplierSources(supplier: Supplier): Map<string, SourceDocumentData> {
  const documents = [...supplier.contracts.map((c) => c.sourceDocument), ...supplier.bids.map((b) => b.sourceDocument), ...supplier.registerSources];
  return new Map(documents.map((d) => [d.id, d]));
}
