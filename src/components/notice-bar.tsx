/**
 * One line above the header on every page: the notice that the data is
 * unverified (informs; never warns) with a link to the data-coverage page,
 * then the date the data is as of (from 768px; the footer always has it) and
 * the scope switcher. Server component; the link and the switcher are the
 * client parts.
 */
import { Info } from "lucide-react";
import { getDistrictProjectCounts, getLatestImportRun } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { NOTICE } from "@/lib/labels";
import { DistrictSwitcher } from "./district-switcher";
import { NoticeLink } from "./notice-link";

export async function NoticeBar() {
  const [lead, rest] = NOTICE;
  const [counts, run] = await Promise.all([getDistrictProjectCounts(), getLatestImportRun()]);
  const withData = [...counts.keys()];
  return (
    // Above the sticky header, so the scope menu opens over it.
    <div className="relative z-40 border-b border-brand-border bg-brand-soft text-fg">
      <div className="mx-auto flex max-w-page items-center justify-between gap-3 px-4 text-small sm:px-6">
        <aside aria-label="Сайтын мэдэгдэл" className="flex items-start gap-2 py-2">
          <Info aria-hidden="true" size={16} className="mt-0.5 flex-none text-link" />
          <p className="m-0">
            <strong className="font-semibold">{lead}</strong> {rest} <NoticeLink />
          </p>
        </aside>
        <div className="flex flex-none items-center gap-2 sm:gap-3">
          {run ? (
            <p className="m-0 hidden text-fg-muted md:block">
              Өгөгдлийн огноо: <span className="font-medium text-fg tabular-nums">{formatDate(run.asOfDate)}</span>
            </p>
          ) : null}
          <DistrictSwitcher withData={withData} />
        </div>
      </div>
    </div>
  );
}
