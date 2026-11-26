/**
 * One line above the header on every page: the notice that the data is
 * unverified (informs; never warns) and, at its end, the scope switcher.
 * Server component; the switcher is the client part.
 */
import { Info } from "lucide-react";
import { getDistrictProjectCounts } from "@/lib/data/queries";
import { NOTICE } from "@/lib/labels";
import { DistrictSwitcher } from "./district-switcher";

export async function NoticeBar() {
  const [lead, rest] = NOTICE;
  const withData = [...(await getDistrictProjectCounts()).keys()];
  return (
    // Above the sticky header, so the scope menu opens over it.
    <div className="relative z-40 border-b border-brand-border bg-brand-soft text-fg">
      <div className="mx-auto flex max-w-page items-center justify-between gap-3 px-4 text-small sm:px-6">
        <aside aria-label="Сайтын мэдэгдэл" className="flex items-start gap-2 py-2">
          <Info aria-hidden="true" size={16} className="mt-0.5 flex-none text-link" />
          <p className="m-0">
            <strong className="font-semibold">{lead}</strong> {rest}
          </p>
        </aside>
        <DistrictSwitcher withData={withData} />
      </div>
    </div>
  );
}
