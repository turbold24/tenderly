import { DataTabs } from "@/components/data-tabs";
import { GapQueue, type GapQueueRow } from "@/components/gap-queue";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { type Gap, type UnverifiedCounts, computeGaps } from "@/lib/data/gaps";
import { getGapRows, scopeOf } from "@/lib/data/queries";
import { type District, getUnit, scopeLabel } from "@/lib/districts";
import { GAPS, STEP_LABELS } from "@/lib/labels";
import { submitFormHref } from "@/lib/submit";

/** One gap as the row words it: what is missing, how many, and which rows. */
function gapLine(gap: Gap): Pick<GapQueueRow["gaps"][number], "text" | "state" | "detail"> {
  switch (gap.type) {
    case "bidList":
      return { text: `${GAPS.types.bidList} · ${gap.tenders.length} тендер`, detail: gap.tenders.join(", ") };
    case "handover":
      return { text: `${GAPS.types.handover} · ${gap.contracts} гэрээ` };
    default:
      // The badge says whether the step was searched; with nothing recorded there is no badge.
      return { text: STEP_LABELS[gap.type], state: gap.state };
  }
}

/** "Баталгаажаагүй мөр: төсөв 2, тендер 1"; null when every row is verified. */
function unverifiedLine(counts: UnverifiedCounts): string | null {
  const parts = (Object.keys(counts) as (keyof UnverifiedCounts)[])
    .filter((key) => counts[key] > 0)
    .map((key) => `${GAPS.unverified[key]} ${counts[key]}`);
  return parts.length > 0 ? `${GAPS.unverified.lead}: ${parts.join(", ")}` : null;
}

/**
 * The gap queue for one district or the whole city: what each project's
 * money trail is still missing, largest budget first, and (when the team's
 * form is configured) a link to send the missing document in.
 */
export async function GapsPage({ district }: { district?: District }) {
  const { projects, totals } = computeGaps(await getGapRows(scopeOf(district)));
  const rows: GapQueueRow[] = projects.map((p) => ({
    slug: p.slug,
    id: p.id,
    name: p.name,
    district: getUnit(p.districtCode)?.name ?? p.districtCode,
    amountMnt: p.amountMnt,
    types: p.types,
    gaps: p.gaps.map((gap) => ({
      type: gap.type,
      ...gapLine(gap),
      href: submitFormHref({ projectId: p.id, item: gap.type === "bidList" ? `${GAPS.items.bidList} (${gap.tenders.join(", ")})` : GAPS.items[gap.type] }),
    })),
    unverified: unverifiedLine(p.unverified),
  }));
  const withForm = rows.some((row) => row.gaps.some((gap) => gap.href !== null));
  const of = (part: { have: number; of: number }) => `${part.have} / ${part.of}`;

  return (
    <div className="grid gap-8">
      <DataTabs current="/dutuu" district={district} />
      <PageHead scope={scopeLabel(district)} title={GAPS.title}>
        <p className="m-0 max-w-[65ch]">{GAPS.intro}</p>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">{GAPS.caution}</p>
        {withForm ? <p className="m-0 max-w-[65ch] text-small text-fg-muted">{GAPS.submitIntro}</p> : null}
      </PageHead>

      <StatTiles className="sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={GAPS.tiles.projects} value={`${projects.length} / ${totals.projects}`} />
        <StatTile label={GAPS.tiles.contract} value={`${totals.byType.contract} / ${totals.projects}`} />
        <StatTile label={GAPS.tiles.bidList} value={of(totals.openBidLists)} />
        <StatTile label={GAPS.tiles.handover} value={of(totals.noHandover)} />
      </StatTiles>

      <GapQueue rows={rows} counts={totals.byType} showDistrict={district === undefined} />
    </div>
  );
}
