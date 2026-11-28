"use client";

/**
 * The khoroo page's picker: the same khoroos as a map of outlines or as a
 * grid of numbered tiles, shaded alike, with a switch between the two. A
 * click selects a khoroo and lists its money and projects beside the picker.
 * The page can open on a khoroo (`initial`, from `?khoroo=`); when that khoroo
 * came from the reader's location, the panel says it is approximate. A
 * district without outlines has the grid only; one with no khoroo far larger
 * than the rest has a single map. Every khoroo's projects are
 * also listed further down the page, so nothing depends on this component.
 */
import { Grid3x3, Map as MapIcon, MapPin, X } from "lucide-react";
import NextLink from "next/link";
import { useState } from "react";
import { cx } from "@/lib/cx";
import type { KhorooMap } from "@/lib/khoroo";
import { KhorooMapLegend, KhorooMapSvg, mapStep } from "./khoroo-map";
import { card } from "./card";
import { type KhorooMoney, KhorooMoneyList } from "./khoroo-money";
import { SegmentedControl } from "./segmented-control";

export type KhorooProject = { slug: string; id: string; name: string };

type View = "map" | "grid";

export function KhorooExplorer({ districtName, numbers, initial = null, located = false, money, projects, maps }: {
  districtName: string;
  numbers: number[];
  /** The khoroo the page opens on, if any. */
  initial?: number | null;
  /** True when `initial` was found from the reader's location. */
  located?: boolean;
  /** Each khoroo's total cost per budget level, by khoroo number. */
  money: Record<number, KhorooMoney[]>;
  /** Each khoroo's projects, by khoroo number. */
  projects: Record<number, KhorooProject[]>;
  /** The outlines, where the district has them: the enlarged centre and the whole district. */
  maps: { centre: KhorooMap; all: KhorooMap; outer: number[] } | null;
}) {
  const [view, setView] = useState<View>(maps ? "map" : "grid");
  const [selected, setSelected] = useState<number | null>(initial);
  const counts = new Map(numbers.map((n) => [n, projects[n]?.length ?? 0]));
  const select = (n: number) => setSelected((current) => (current === n ? null : n));
  const rows = selected === null ? [] : (projects[selected] ?? []);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section aria-labelledby="picker" className={card("grid gap-4", { pad: "md" })}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="picker" className="m-0 scroll-mt-24 text-h4">
            Хороод
          </h2>
          {maps ? (
            <SegmentedControl
              label="Харагдац"
              value={view}
              onChange={setView}
              options={[
                { key: "map", label: "Газрын зураг", icon: MapIcon },
                { key: "grid", label: "Хүснэгт", icon: Grid3x3 },
              ]}
            />
          ) : null}
        </div>
        <KhorooMapLegend />

        {view === "map" && maps && maps.outer.length === 0 ? (
          // No khoroo is left out of the centre: the one map is the whole district.
          <KhorooMapSvg
            map={maps.all}
            counts={counts}
            label={`${districtName} дүүргийн бүх хороо, төслийн тоогоор будсан`}
            fontSize={28}
            selected={selected}
            onSelect={select}
          />
        ) : view === "map" && maps ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-start">
            <figure className="m-0 grid gap-2">
              <figcaption className="text-small text-fg-muted">
                Төвийн хэсэг, томруулсан ({maps.centre.shapes.length} хороо). Захын {maps.outer.length} том хороог хажуугийн
                зурагт харуулав.
              </figcaption>
              <KhorooMapSvg
                map={maps.centre}
                counts={counts}
                label={`${districtName} дүүргийн төвийн хороод, төслийн тоогоор будсан`}
                fontSize={17}
                selected={selected}
                onSelect={select}
              />
            </figure>
            <figure className="m-0 grid gap-2">
              <figcaption className="text-small text-fg-muted">Дүүрэг бүхэлдээ</figcaption>
              <KhorooMapSvg
                map={maps.all}
                counts={counts}
                label={`${districtName} дүүргийн бүх хороо, төслийн тоогоор будсан`}
                fontSize={44}
                labelOnly={new Set(maps.outer)}
                selected={selected}
                onSelect={select}
              />
            </figure>
          </div>
        ) : (
          <ul className="m-0 grid list-none grid-cols-5 gap-1.5 p-0 sm:grid-cols-8 md:grid-cols-9">
            {numbers.map((n) => {
              const count = counts.get(n) ?? 0;
              const step = mapStep(count);
              return (
                <li key={n}>
                  <button
                    type="button"
                    aria-pressed={selected === n}
                    aria-label={`${n}-р хороо: ${count} төсөл`}
                    onClick={() => select(n)}
                    className={cx(
                      "relative grid aspect-square w-full cursor-pointer place-items-center overflow-hidden rounded-lg border border-line-strong p-0 font-[inherit] tabular-nums",
                      step.bg,
                      "hover:border-fg aria-pressed:border-fg aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-focus",
                    )}
                  >
                    <span className={cx("relative grid leading-tight", step.ink)}>
                      <span className="text-small font-semibold">{n}</span>
                      {count > 0 ? <span className="text-micro font-medium">{count}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside aria-live="polite" className={card("lg:sticky lg:top-22", { pad: "md" })}>
        {selected === null ? (
          <div className="grid justify-items-center gap-2 py-8 text-center">
            <MapPin aria-hidden="true" size={28} className="text-link" />
            <p className="m-0 font-semibold">Хороо сонгоно уу</p>
            <p className="m-0 text-small text-fg-muted">Хороон дээр дарж төслүүдийг нь харна.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 flex items-center gap-2 text-h4">
                <MapPin aria-hidden="true" size={18} className="text-link" />
                {selected}-р хороо
              </h2>
              <button
                type="button"
                aria-label="Сонголтыг арилгах"
                onClick={() => setSelected(null)}
                className="grid size-9 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-fg-muted hover:bg-surface-muted hover:text-fg"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            {located && selected === initial ? (
              <p className="m-0 rounded-lg bg-brand-soft px-3 py-2 text-small text-fg">
                Таны байршлаар тодорхойлсон. Хилийн зураг албан ёсных биш тул ойролцоо: буруу бол зураг дээрээс хороогоо сонгоно уу.
              </p>
            ) : null}
            <p className="m-0 text-small text-fg-muted tabular-nums">Нэрэндээ энэ хороог бичсэн төсөл: {rows.length}</p>
            {rows.length > 0 ? <KhorooMoneyList money={money[selected] ?? []} /> : null}
            {rows.length > 0 ? (
              <ul className="m-0 grid max-h-[60vh] list-none gap-0 overflow-y-auto p-0">
                {rows.map((p) => (
                  <li key={p.slug} className="grid gap-0.5 border-t border-line py-2.5 first:border-t-0">
                    <NextLink
                      href={`/tusul/${p.slug}`}
                      className="line-clamp-2 text-small font-medium text-fg underline decoration-line-strong underline-offset-[3px] hover:decoration-link hover:decoration-2"
                    >
                      {p.name}
                    </NextLink>
                    <span className="text-caption font-normal text-fg-muted">{p.id}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="m-0 text-small">
              <a href={`#khoroo-${selected}`} className="text-link">
                Доорх жагсаалтад үзэх
              </a>
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
