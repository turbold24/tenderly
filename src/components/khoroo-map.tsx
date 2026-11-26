/**
 * The khoroo map: one outline per khoroo, shaded by how many projects name
 * it, each linking to that khoroo's project list further down the page. A
 * drawing of unofficial outlines, not a legal map; the list under it carries
 * the same information as text.
 */
import type { KhorooMap } from "@/lib/khoroo";

/** Shading steps: none, 1-2, 3-4, 5 or more projects. */
export const MAP_STEPS = [
  { min: 5, label: "5 ба түүнээс олон", opacity: 0.85 },
  { min: 3, label: "3–4", opacity: 0.55 },
  { min: 1, label: "1–2", opacity: 0.28 },
] as const;

function opacityFor(count: number): number {
  return MAP_STEPS.find((s) => count >= s.min)?.opacity ?? 0;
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
    <svg viewBox={`-4 -4 ${map.width + 8} ${map.height + 8}`} role="img" aria-label={label} className="block h-auto w-full">
      {map.shapes.map((s) => {
        const count = counts.get(s.number) ?? 0;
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
            <path d={s.path} fillRule="evenodd" className="fill-surface-muted" />
            <path
              d={s.path}
              fillRule="evenodd"
              fillOpacity={opacityFor(count)}
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
              className="fill-brand stroke-line-strong group-hover:stroke-fg group-focus-visible:stroke-fg group-aria-[current]:stroke-fg group-aria-[current]:stroke-[3px]"
            />
            {fits ? (
              <text
                x={s.labelX}
                y={s.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                className="pointer-events-none fill-fg font-semibold tabular-nums"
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
          <span aria-hidden="true" className="relative inline-block size-3.5 overflow-hidden rounded-[2px] border border-line-strong bg-surface-muted">
            <span className="absolute inset-0 bg-brand" style={{ opacity: s.opacity }} />
          </span>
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
