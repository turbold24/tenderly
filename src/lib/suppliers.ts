/**
 * Who a supplier is, across bids and contracts.
 *
 * A row with a register number belongs to that register. A row without one
 * is grouped with the rows that spell the name the same way (case and
 * spacing aside): that is a match by name, not a verified identity, and the
 * pages say so. Rows are never merged across the two kinds, and a legal-form
 * suffix is never dropped to make two names equal: "Булган Өндөр ХХК" and
 * "Булган өндөр" stay two suppliers. `similarKey` only lets the page point
 * at such look-alikes, and lets the repeat-winner rule refuse to decide when
 * they would change its result.
 */
import { createHash } from "node:crypto";

export type SupplierRow = { supplierRegister: string | null; supplierName: string };

export type SupplierIdentity = {
  /** Stable grouping key: `r:<register>` or `n:<folded name>`. */
  key: string;
  /** URL segment of the supplier page. */
  slug: string;
  register: string | null;
  /** True when the rows are grouped by name only (no register number). */
  byName: boolean;
  /** The name without legal-form words and punctuation; equal for look-alikes. */
  similarKey: string;
};

/** Case and spacing folded; the same folding the import uses for duplicate bids. */
export function foldName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

const LEGAL_FORMS = new Set(["ххк", "хк", "ххн", "ббн", "ббсб", "тбб", "нөхөрлөл", "llc", "ltd", "jsc"]);

export function similarKey(name: string): string {
  return foldName(name)
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .split(" ")
    .filter((word) => word !== "" && !LEGAL_FORMS.has(word))
    .join(" ");
}

export function supplierIdentity(row: SupplierRow): SupplierIdentity {
  const register = row.supplierRegister?.trim() || null;
  const similar = similarKey(row.supplierName);
  if (register !== null) {
    const slug = /^[0-9A-Za-zА-Яа-яЁёӨөҮү]+$/.test(register) ? `rd-${register.toLowerCase()}` : `rd-${shortHash(register)}`;
    return { key: `r:${register}`, slug, register, byName: false, similarKey: similar };
  }
  const folded = foldName(row.supplierName);
  return { key: `n:${folded}`, slug: `n-${shortHash(folded)}`, register: null, byName: true, similarKey: similar };
}

function shortHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}
