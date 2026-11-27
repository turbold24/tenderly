/**
 * The home page's districts section, on the map (shown first) or as cards.
 * Both views show the same nine districts from the same summaries.
 */
import { LayoutGrid, Map as MapIcon } from "lucide-react";
import type { DistrictSummary } from "@/lib/data/district-summaries";
import { districtMap } from "@/lib/district-map";
import { districtPath } from "@/lib/districts";
import { AMOUNT_SCOPE, BUDGET_LEVEL } from "@/lib/labels";
import { DistrictCard } from "./district-card";
import { DistrictMap } from "./district-map";
import { Tabs } from "./tabs";

const MAP = districtMap(720);

export function DistrictExplorer({ summaries }: { summaries: DistrictSummary[] }) {
  // Districts with data first, as the cards have always been ordered.
  const ordered = [...summaries.filter((s) => s.projectCount > 0), ...summaries.filter((s) => s.projectCount === 0)];
  return (
    <Tabs
      label="Дүүргүүдийн харагдац"
      initial="map"
      headClassName="flex flex-wrap items-end justify-between gap-x-6 gap-y-3"
      listClassName="flex w-fit gap-1 rounded-lg border border-line bg-surface p-1"
      tabClassName="inline-flex items-center gap-2 rounded-md border-0 bg-transparent px-3 text-small font-medium text-fg-muted hover:bg-surface-muted hover:text-fg aria-selected:bg-brand-soft aria-selected:font-semibold aria-selected:text-link"
      before={
        <div className="grid gap-1">
          <h2 id="districts-title" className="m-0 text-h2">
            Дүүргүүд
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Өгөгдөл нь орсон дүүргийг нээж үзнэ үү. Бусад дүүргийн өгөгдлийг шат дараатай нэмнэ.
          </p>
        </div>
      }
      items={[
        {
          key: "cards",
          tab: (
            <>
              <LayoutGrid aria-hidden="true" size={16} /> Карт
            </>
          ),
          panel: (
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {ordered.map((s) => (
                <DistrictCard key={s.district.code} summary={s} />
              ))}
            </ul>
          ),
        },
        {
          key: "map",
          tab: (
            <>
              <MapIcon aria-hidden="true" size={16} /> Газрын зураг
            </>
          ),
          panel: (
            <DistrictMap
              map={MAP}
              districts={summaries.map(({ district, projectCount, totals }) => ({
                code: district.code,
                name: district.name,
                short: district.short,
                khorooCount: district.khorooCount,
                projectCount,
                href: districtPath(district),
                totals: totals.map((t) => ({
                  label: totals.length > 1 ? `${AMOUNT_SCOPE.TOTAL_COST}, ${BUDGET_LEVEL[t.level].toLowerCase()}` : AMOUNT_SCOPE.TOTAL_COST,
                  amountMnt: t.totalMnt.toString(),
                })),
              }))}
            />
          ),
        },
      ]}
    />
  );
}
