import NextLink from "next/link";
import { DataTabs } from "@/components/data-tabs";
import { Link } from "@/components/link";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { getUnit } from "@/lib/districts";
import { REPORTS } from "@/lib/labels";
import { getPrisma } from "@/lib/prisma";
import { reviewedReportsByProject } from "@/lib/reports/store";

const EMPTY = "m-0 rounded-xl border border-line bg-surface p-4 text-fg-muted shadow-card sm:p-6";

/**
 * /medeelel: what readers have reported, project by project. Only reports
 * the team has reviewed, and only as counts per issue; never a report's text
 * (see "Citizen reports" in SPEC.md). One page for the whole site: a report
 * is sent from a project's own page, which every row links to.
 */
export async function ReportsPage() {
  const rows = await reviewedReportsByProject(getPrisma());
  const P = REPORTS.page;

  const perIssue = new Map<string, number>();
  for (const row of rows) for (const c of row.counts) perIssue.set(c.label, (perIssue.get(c.label) ?? 0) + c.count);
  const top = [...perIssue].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "mn"))[0];

  return (
    <div className="grid gap-8">
      <DataTabs current="/medeelel" />
      <PageHead scope="Өгөгдлийн тухай" title={P.title}>
        <p className="m-0 max-w-[65ch]">{P.intro}</p>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">{P.caution}</p>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">{P.how}</p>
      </PageHead>

      {rows.length === 0 ? (
        <div className={`${EMPTY} grid gap-2`}>
          <p className="m-0">{P.empty}</p>
          <p className="m-0 text-small">
            <Link href="/tusul">{P.allProjects}</Link>
          </p>
        </div>
      ) : (
        <>
          <StatTiles>
            <StatTile label={P.tiles.projects} value={rows.length} />
            <StatTile label={P.tiles.reports} value={rows.reduce((n, row) => n + row.total, 0)} />
            {top ? <StatTile label={P.tiles.topIssue} value={<span className="text-h4">{top[0]}</span>} note={`${top[1]} ${P.total}`} /> : null}
          </StatTiles>

          <ul aria-label={P.title} className="m-0 list-none overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-card">
            {rows.map(({ project, total, counts }) => (
              <li key={project.id} className="grid gap-3 border-t border-line px-4 py-4 first:border-t-0 sm:px-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 sm:gap-x-6">
                  <div className="grid min-w-0 gap-1">
                    <h2 className="m-0 text-body font-semibold">
                      <NextLink
                        href={`/tusul/${project.slug}#complaints`}
                        className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] hover:decoration-link hover:decoration-2"
                      >
                        {project.name}
                      </NextLink>
                    </h2>
                    <p className="m-0 text-small text-fg-muted">
                      {project.id} · {getUnit(project.districtCode)?.name ?? project.districtCode}
                    </p>
                  </div>
                  <p className="m-0 grid flex-none text-right">
                    <span className="text-amount-lg tabular-nums">{total}</span>
                    <span className="text-[12px] leading-4 text-fg-muted">{P.total}</span>
                  </p>
                </div>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {counts.map((c) => (
                    <li key={c.issue} className="flex items-baseline gap-2 rounded-md border border-line bg-surface-muted px-3 py-1 text-small">
                      <span>{c.label}</span>
                      <span className="font-semibold tabular-nums">{c.count}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
