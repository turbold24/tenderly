/** GET /khailt.json — the header search's index: every project, supplier and tender code. */
import { getSearchRows, getSupplierRows } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { getUnit } from "@/lib/districts";
import { buildSearchIndex } from "@/lib/search";

// Reads the database on every request, like the pages (see the root layout).
export const dynamic = "force-dynamic";

export async function GET() {
  const [rows, supplierRows] = await Promise.all([getSearchRows(), getSupplierRows("all")]);
  const entries = buildSearchIndex({
    projects: rows.projects.map((p) => ({ slug: p.slug, id: p.id, name: p.name, districtName: getUnit(p.districtCode)?.name ?? null, aimag: getUnit(p.districtCode)?.kind === "aimag" })),
    suppliers: buildSuppliers(supplierRows).map((s) => ({ slug: s.identity.slug, names: s.names, register: s.identity.register })),
    tenders: rows.tenders,
  });
  return Response.json({ entries });
}
