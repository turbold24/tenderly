/**
 * The home page's chart: for each step of the money trail, how many projects
 * are in each search state. One bar per step, split by state in the same
 * looks as the money-trail strip (solid, dashed, dotted); the counts beside
 * it carry the meaning, the bar is decoration.
 */
import type { CSSProperties } from "react";
import type { SearchStatus } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { STEP_LABELS } from "@/lib/labels";
import { SEARCH_STATES, STATES } from "@/lib/states";
import { NO_INFO, STEPS } from "@/lib/steps";

type Key = SearchStatus | "NONE";
const KEYS: Key[] = [...SEARCH_STATES, "NONE"];

const SEGMENT: Record<Key, string> = {
  FOUND: "bg-brand",
  SEARCHED_NOT_FOUND: "border border-dashed border-searched-not-found-border bg-searched-not-found-bg",
  NOT_SEARCHED: "border border-dotted border-not-searched-border",
  NONE: "bg-surface-muted",
};

function labelOf(key: Key) {
  return key === "NONE" ? NO_INFO.label : STATES[key].label;
}

export function TrailCoverage({ steps }: {
  /** Each project's four step states, in step order; null: nothing recorded. */
  steps: (SearchStatus | null)[][];
}) {
  const rows = STEPS.map((step, i) => {
    const counts: Record<Key, number> = { FOUND: 0, SEARCHED_NOT_FOUND: 0, NOT_SEARCHED: 0, NONE: 0 };
    for (const project of steps) counts[project[i] ?? "NONE"] += 1;
    return { step, counts };
  });
  const used = KEYS.filter((k) => rows.some((r) => r.counts[k] > 0));

  return (
    <div className="grid gap-5">
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-small text-fg-muted" aria-hidden="true">
        {used.map((k) => (
          <li key={k} className="inline-flex items-center gap-2">
            <span className={cx("box-border block h-3 w-5 rounded-[2px]", SEGMENT[k])} />
            {labelOf(k)}
          </li>
        ))}
      </ul>
      <ol className="m-0 grid list-none gap-4 p-0">
        {rows.map(({ step, counts }, i) => (
          <li key={step.key} className="grid gap-1.5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center sm:gap-x-4">
            <span className="text-body font-semibold">
              <span className="mr-2 text-fg-muted tabular-nums">{step.number}</span>
              {STEP_LABELS[step.key]}
            </span>
            <span className="grid gap-1.5">
              <span
                aria-hidden="true"
                className="td-grow flex h-3 gap-[3px]"
                style={{ "--i": i } as CSSProperties}
              >
                {KEYS.filter((k) => counts[k] > 0).map((k) => (
                  <span
                    key={k}
                    className={cx("box-border block h-full min-w-1.5 rounded-[2px]", SEGMENT[k])}
                    style={{ flexGrow: counts[k], flexBasis: 0 }}
                  />
                ))}
              </span>
              <span className="text-small tabular-nums text-fg-muted">
                {KEYS.filter((k) => counts[k] > 0).map((k, n) => (
                  <span key={k}>
                    {n > 0 ? " · " : null}
                    {labelOf(k)} <span className="font-semibold text-fg">{counts[k]}</span>
                  </span>
                ))}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
