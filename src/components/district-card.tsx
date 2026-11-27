/**
 * A district on the city pages. With data it is a card that links into the
 * district; without, a dashed card that says no data is entered yet.
 */
import { ArrowRight } from "lucide-react";
import NextLink from "next/link";
import type { CSSProperties } from "react";
import type { DistrictSummary } from "@/lib/data/district-summaries";
import { districtPath } from "@/lib/districts";
import { cx } from "@/lib/cx";
import { AMOUNT_SCOPE, BUDGET_LEVEL } from "@/lib/labels";
import { Amount } from "./amount";

export function DistrictCard({
  summary: { district, projectCount, totals },
  path = "",
  action = "Тоймыг үзэх",
  className,
  style,
}: {
  summary: DistrictSummary;
  /** The page inside the district the card opens ("" is its overview). */
  path?: string;
  action?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const head = (
    <div className="flex items-center justify-between gap-3 text-caption font-medium text-fg-muted">
      <span>{district.short}</span>
      <span className="tabular-nums">{district.khorooCount} хороо</span>
    </div>
  );
  if (projectCount === 0) {
    return (
      <li className={cx("grid content-start gap-3 rounded-xl border border-dashed border-line-strong p-4 sm:p-5", className)} style={style}>
        {head}
        <h3 className="m-0 text-h3 text-fg-muted">{district.name} дүүрэг</h3>
        <p className="m-0 text-small text-fg-muted">Өгөгдөл ороогүй</p>
      </li>
    );
  }
  return (
    <li
      className={cx(
        "td-line relative grid content-start gap-3 rounded-xl border border-brand-border bg-surface p-4 shadow-card hover:border-brand sm:p-5",
        className,
      )}
      style={style}
    >
      {head}
      <h3 className="m-0 text-h3">
        <NextLink
          href={districtPath(district, path)}
          className="rounded-[2px] text-fg no-underline after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {district.name} дүүрэг
        </NextLink>
      </h3>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-small">
        <div className="grid">
          <dt className="text-caption font-normal text-fg-muted">Төсөл</dt>
          <dd className="m-0 font-semibold tabular-nums">{projectCount}</dd>
        </div>
        {totals.map((t) => (
          <div key={t.level} className="grid">
            <dt className="text-caption font-normal text-fg-muted">
              {AMOUNT_SCOPE.TOTAL_COST}
              {totals.length > 1 ? `, ${BUDGET_LEVEL[t.level].toLowerCase()}` : ""}
            </dt>
            <dd className="m-0">
              <Amount value={t.totalMnt} compact />
            </dd>
          </div>
        ))}
      </dl>
      <span className="inline-flex items-center gap-1.5 text-small font-semibold text-link">
        {action} <ArrowRight aria-hidden="true" size={16} />
      </span>
    </li>
  );
}
