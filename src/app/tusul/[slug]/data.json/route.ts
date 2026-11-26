/** GET /tusul/<slug>/data.json — the project page's data as a JSON download. */
import { projectExport } from "@/lib/data/export";
import { getLatestImportRun, getProjectPage } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";

// Reads the database on every request, like the pages (see the root layout).
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getProjectPage(slug);
  if (!data) return Response.json({ error: "Төсөл олдсонгүй" }, { status: 404 });
  const asOf = formatDate((await getLatestImportRun())?.asOfDate);
  const body = JSON.stringify(projectExport(data.project, data.sources, asOf), null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="tenderly-${data.project.slug}.json"`,
    },
  });
}
