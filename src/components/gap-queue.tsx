"use client";

/**
 * The gap queue's list: one row per project with what is missing from it,
 * and a filter by the kind of gap. Filtering happens in the browser, so the
 * page reads nothing request-specific and every row is in the server-rendered
 * HTML. The rows arrive sorted, largest budget first.
 */
import NextLink from "next/link";
import { useState } from "react";
import type { SearchStatus } from "@/generated/prisma/enums";
import { GAP_TYPES, type Gap, type GapType } from "@/lib/data/gaps";
import { AMOUNT_SCOPE, GAPS } from "@/lib/labels";
import { NO_INFO } from "@/lib/steps";
import { Amount } from "./amount";
import { Badge } from "./badge";
import { SelectField } from "./field";
import { Link } from "./link";

export type GapQueueRow = {
  slug: string;
  id: string;
  name: string;
  /** The district's name, shown on the city-wide list. */
  district: string;
  /** A digit string; null: unknown. */
  amountMnt: string | null;
  types: GapType[];
  gaps: {
    type: Gap["type"];
    text: string;
    /** A missing step's search state; null: nothing recorded about a search. Absent on the other gaps. */
    state?: Exclude<SearchStatus, "FOUND"> | null;
    /** The rows concerned, e.g. tender codes. */
    detail?: string;
    /** The prefilled form; null when the form is not configured. */
    href: string | null;
  }[];
  /** "Баталгаажаагүй мөр: төсөв 2, тендер 1"; null when there is none. */
  unverified: string | null;
};

const ALL = "*";

export function GapQueue({ rows, counts, showDistrict }: { rows: GapQueueRow[]; counts: Record<GapType, number>; showDistrict: boolean }) {
  const [type, setType] = useState(ALL);
  const shown = type === ALL ? rows : rows.filter((row) => row.types.includes(type as GapType));

  if (rows.length === 0) {
    return <p className="m-0 rounded-xl border border-line bg-surface p-4 text-fg-muted shadow-card sm:p-6">{GAPS.empty}</p>;
  }

  return (
    <section aria-label={GAPS.title} className="grid gap-4">
      <form
        aria-label={GAPS.filterLabel}
        className="grid gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:max-w-md"
        onSubmit={(e) => e.preventDefault()}
      >
        <SelectField
          id="gap-type"
          label={GAPS.filterLabel}
          value={type}
          onChange={setType}
          options={[
            { value: ALL, label: `${GAPS.all} (${rows.length})` },
            ...GAP_TYPES.filter((t) => counts[t] > 0).map((t) => ({ value: t, label: `${GAPS.types[t]} (${counts[t]})` })),
          ]}
        />
      </form>
      <p role="status" className="m-0 text-small text-fg-muted">
        {shown.length} төсөл
      </p>
      {shown.length > 0 ? (
        <ul className="m-0 list-none overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-card">
          {shown.map((row) => (
            <GapRow key={row.slug} row={row} showDistrict={showDistrict} />
          ))}
        </ul>
      ) : (
        <p className="m-0 rounded-xl border border-line bg-surface p-4 text-fg-muted shadow-card sm:p-6">{GAPS.none}</p>
      )}
    </section>
  );
}

function GapRow({ row, showDistrict }: { row: GapQueueRow; showDistrict: boolean }) {
  return (
    <li className="grid gap-3 border-t border-line px-4 py-4 first:border-t-0 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 sm:gap-x-6">
        <div className="grid min-w-0 gap-1">
          <h2 className="m-0 text-body font-semibold">
            <NextLink
              href={`/tusul/${row.slug}`}
              className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] hover:decoration-link hover:decoration-2"
            >
              {row.name}
            </NextLink>
          </h2>
          <p className="m-0 text-small text-fg-muted">
            {row.id}
            {showDistrict ? ` · ${row.district}` : ""}
          </p>
        </div>
        <div className="grid flex-none text-right">
          <span className="text-[12px] leading-4 text-fg-muted">{AMOUNT_SCOPE.TOTAL_COST}</span>
          <Amount value={row.amountMnt === null ? null : BigInt(row.amountMnt)} compact />
        </div>
      </div>
      {row.gaps.length > 0 ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {row.gaps.map((gap) => (
            <li
              key={gap.type}
              className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 rounded-md border border-line bg-surface-muted px-3 py-1"
            >
              <div className="grid min-w-0 gap-0.5">
                <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-small font-medium">
                  {gap.text}
                  {gap.state ? <Badge state={gap.state} /> : null}
                  {gap.state === null ? <span className="font-normal text-fg-muted">{NO_INFO.label}</span> : null}
                </p>
                {gap.detail ? <p className="m-0 text-caption break-words text-fg-muted tabular-nums">{gap.detail}</p> : null}
              </div>
              {gap.href ? (
                <Link href={gap.href} external block className="flex-none text-small">
                  {GAPS.submit}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {row.unverified ? <p className="m-0 text-small text-fg-muted">{row.unverified}</p> : null}
    </li>
  );
}
