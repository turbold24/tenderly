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
  const asOf = formatDate(run?.asOfDate);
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
          {asOf ? (
            <>
              <p className="m-0 hidden items-center gap-2 text-fg-muted md:flex">
                <span aria-hidden="true" className="size-1.5 flex-none rounded-full bg-brand" />
                <span>
                  Өгөгдлийн огноо:{" "}
                  <time dateTime={asOf} className="font-semibold text-fg tabular-nums">
                    {asOf}
                  </time>
                </span>
              </p>
              <span aria-hidden="true" className="hidden h-4 w-px bg-line-strong md:block" />
            </>
          ) : null}
          <DistrictSwitcher withData={withData} />
        </div>
      </div>
    </div>
  );
}
