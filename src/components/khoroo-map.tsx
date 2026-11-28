/**
 * The khoroo map: one outline per khoroo, shaded by how many projects name
 * it, each linking to that khoroo's project list further down the page. A
 * drawing of unofficial outlines, not a legal map; the list under it carries
 * the same information as text.
 */
import type { KhorooMap } from "@/lib/khoroo";

/**
 * Shading steps: none, 1-2, 3-4, 5 or more projects. Three fixed steps of the teal ramp, each a
 * lightness apart, so the steps read without a legend and the number on top always has contrast:
 * ink on the two light steps, white on the dark one.
 */
export const MAP_STEPS = [
  { min: 5, label: "5 ба түүнээс олон", fill: "fill-teal-700", bg: "bg-teal-700", text: "fill-white", ink: "text-white" },
  { min: 3, label: "3–4", fill: "fill-teal-400", bg: "bg-teal-400", text: "fill-fg", ink: "text-fg" },
  { min: 1, label: "1–2", fill: "fill-teal-200", bg: "bg-teal-200", text: "fill-fg", ink: "text-fg" },
] as const;

/** A khoroo no project names. */
export const MAP_EMPTY = { fill: "fill-surface-muted", bg: "bg-surface-muted", text: "fill-fg-muted", ink: "text-fg-muted" } as const;

export function mapStep(count: number) {
  return MAP_STEPS.find((s) => count >= s.min) ?? MAP_EMPTY;
}

export function KhorooMapSvg({ map, counts, label, fontSize = 15, labelOnly, hrefBase = "", selected = null, onSelect }: {
  map: KhorooMap;
  counts: ReadonlyMap<number, number>;
  /** What the drawing is, for screen readers. */
  label: string;
  fontSize?: number;
  /** Label only these khoroos (the overview, where the small ones would overlap). */
  labelOnly?: ReadonlySet<number>;
  /** The page holding the khoroo lists, when the map is drawn on another page. */
  hrefBase?: string;
  /** With onSelect a click selects the khoroo and does not jump to its list; `selected` is outlined. */
  selected?: number | null;
  onSelect?: (khoroo: number) => void;
}) {
  return (
    <svg viewBox={`-4 -4 ${map.width + 8} ${map.height + 8}`} role="img" aria-label={label} className="block h-auto max-h-[640px] w-full">
      {map.shapes.map((s) => {
        const count = counts.get(s.number) ?? 0;
        const step = mapStep(count);
        const fits = labelOnly ? labelOnly.has(s.number) : s.width >= fontSize * 1.5 && s.height >= fontSize * 1.2;
        return (
          <a
            key={s.number}
            href={`${hrefBase}#khoroo-${s.number}`}
            aria-label={`${s.number}-р хороо: ${count} төсөл`}
            aria-current={selected === s.number ? "true" : undefined}
            onClick={
              onSelect
                ? (e) => {
                    e.preventDefault();
                    onSelect(s.number);
                  }
                : undefined
            }
            className="group"
          >
            <title>{`${s.number}-р хороо: ${count} төсөл`}</title>
            <path
              d={s.path}
              fillRule="evenodd"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
              className={`${step.fill} stroke-line-strong group-hover:stroke-fg group-focus-visible:stroke-fg group-aria-[current]:stroke-fg group-aria-[current]:stroke-[3px]`}
            />
            {fits ? (
              <text
                x={s.labelX}
                y={s.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                className={`pointer-events-none ${step.text} font-semibold tabular-nums`}
              >
                {s.number}
              </text>
            ) : null}
          </a>
        );
      })}
    </svg>
  );
}

export function KhorooMapLegend() {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-small text-fg-muted">
      {[...MAP_STEPS].reverse().map((s) => (
        <li key={s.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`inline-block size-3.5 rounded-[2px] ${s.bg}`} />
          {s.label} төсөл
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="inline-block size-3.5 rounded-[2px] border border-line-strong bg-surface-muted" />
        Төсөл бүртгэгдээгүй
      </li>
    </ul>
  );
}
