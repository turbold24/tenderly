import type { Metadata } from "next";
import { DistrictCard } from "@/components/district-card";
import { districtSummaries } from "@/lib/data/district-summaries";
import { getProjectList } from "@/lib/data/queries";

export const metadata: Metadata = { title: "Дүүргийн газрын зураг" };

/**
 * Roughly where each district lies, as a column and row on a 4 × 3 grid
 * (from 768px). A schematic, not a map: there are no district outlines in
 * lib/geo yet.
 */
const PLACE: Record<string, [column: number, row: number]> = {
  SHD: [1, 2],
  CHD: [2, 1],
  BGD: [2, 2],
  HUD: [2, 3],
  SBD: [3, 1],
  BZD: [3, 2],
  BND: [4, 1],
  ND: [4, 2],
  BHD: [4, 3],
};

export default async function CityMapPage() {
  const summaries = districtSummaries(await getProjectList("capital"));
  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <p className="m-0 text-caption tracking-wider text-link uppercase">Улаанбаатар хот</p>
        <h1 className="m-0 text-h1">Дүүргийн газрын зураг</h1>
        <p className="m-0 max-w-prose">
          Дүүрэг дээр дарж тухайн дүүргийн хорооны газрын зургийг үзнэ үү. Өгөгдөл нь ороогүй дүүрэг тасархай хүрээтэй.
        </p>
        <p className="m-0 max-w-prose text-small text-fg-muted">
          Дүүргүүдийн байршлыг ойролцоогоор, масштабгүй харуулсан бүдүүвч. Хилийн зураг биш.
        </p>
      </div>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 md:grid-cols-4 md:[&>li]:col-start-(--col) md:[&>li]:row-start-(--row)">
        {summaries.map((s) => {
          const [col, row] = PLACE[s.district.code] ?? [1, 1];
          return (
            <DistrictCard
              key={s.district.code}
              summary={s}
              path="/gazriin-zurag"
              action="Хорооны зураг"
              style={{ "--col": col, "--row": row } as React.CSSProperties}
            />
          );
        })}
      </ul>
    </div>
  );
}
