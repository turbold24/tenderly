"use client";

/**
 * The map of Ulaanbaatar's nine districts on the home page, with a panel
 * beside it for the district under the pointer or focus. A district with
 * data is a link into it; one without says so in the panel and goes nowhere.
 * The outlines are the real ones (lib/geo/README.md), each district where it
 * is, so the central districts are small and the panel carries the detail.
 */
import { ArrowRight, MapPin } from "lucide-react";
import NextLink from "next/link";
import { useState } from "react";
import { cx } from "@/lib/cx";
import type { DistrictMap as DistrictMapData } from "@/lib/district-map";
import { Amount } from "./amount";
import { buttonLinkClass } from "./button";

export type MapDistrict = {
  code: string;
  name: string;
  short: string;
  khorooCount: number;
  projectCount: number;
  /** The district's overview; only read when it has projects. */
  href: string;
  /** Total budgeted cost per budget level, never added together; amountMnt is a digit string. */
  totals: { label: string; amountMnt: string }[];
};

/** Label sizes in map units (the map is 720 wide). */
const FONT = 12;
const FONT_SMALL_SCREEN = 24;
const NO_DATA = "Өгөгдөл ороогүй";

export function DistrictMap({ map, districts }: { map: DistrictMapData; districts: MapDistrict[] }) {
  const withData = districts.filter((d) => d.projectCount > 0);
  const [selectedCode, setSelectedCode] = useState((withData[0] ?? districts[0])?.code);
  const selected = districts.find((d) => d.code === selectedCode);
  const byCode = new Map(districts.map((d) => [d.code, d]));

  return (
    <div className="grid border-y border-line lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="grid min-w-0 gap-3 py-4 lg:pr-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-caption">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <MapPin aria-hidden="true" size={14} className="text-link" /> Улаанбаатар хот
          </span>
          <span className="flex items-center gap-4 text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-brand" /> Өгөгдөлтэй
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-[2px] border border-line-strong bg-surface-muted" /> {NO_DATA}
            </span>
          </span>
        </div>
        <svg viewBox={`-4 -4 ${map.width + 8} ${map.height + 8}`} role="group" aria-label="Улаанбаатарын 9 дүүргийн газрын зураг" className="block h-auto w-full">
          {map.shapes.map((s) => {
            const d = byCode.get(s.code);
            if (!d) return null;
            const has = d.projectCount > 0;
            const label = `${d.name} дүүрэг: ${has ? `${d.projectCount} төсөл` : NO_DATA.toLocaleLowerCase("mn")}`;
            const shape = (
              <>
                <title>{label}</title>
                <path
                  d={s.path}
                  fillRule="evenodd"
                  strokeWidth={1.2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className={cx("stroke-bg", has ? "fill-brand" : "fill-line group-hover:fill-line-strong")}
                />
              </>
            );
            const common = {
              "aria-label": label,
              className: "group cursor-pointer outline-none",
              onMouseEnter: () => setSelectedCode(d.code),
              onFocus: () => setSelectedCode(d.code),
            };
            return has ? (
              <NextLink key={s.code} href={d.href} {...common}>
                {shape}
              </NextLink>
            ) : (
              <g key={s.code} tabIndex={0} role="img" onClick={() => setSelectedCode(d.code)} {...common}>
                {shape}
              </g>
            );
          })}
          {/* Above every shape, so a neighbour never covers an outline or a label. */}
          <g aria-hidden="true" className="pointer-events-none">
            {map.shapes
              .filter((s) => s.code === selectedCode)
              .map((s) => (
                <path key={s.code} d={s.path} fill="none" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-fg" />
              ))}
            {map.shapes.map((s) => {
              const d = byCode.get(s.code);
              if (!d) return null;
              const fill = d.projectCount > 0 ? "fill-on-brand" : "fill-fg";
              const at = { x: s.labelX, y: s.labelY, textAnchor: "middle", dominantBaseline: "central" } as const;
              const fits = (text: string, size: number) => s.width >= text.length * size * 0.62 + 8 && s.height >= size * 1.6;
              // From 640px: the name where it fits, else the short code. Below it the map is about half as
              // large, so only short codes, twice the size, and none on a district too small to hold one.
              return (
                <g key={s.code} className={cx("font-semibold", fill)}>
                  <text {...at} fontSize={FONT} className="hidden sm:block">
                    {fits(d.name, FONT) ? d.name : d.short}
                  </text>
                  {fits(d.short, FONT_SMALL_SCREEN) ? (
                    <text {...at} fontSize={FONT_SMALL_SCREEN} className="sm:hidden">
                      {d.short}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>
        <p className="m-0 max-w-prose-wide text-caption text-fg-muted">
          Дүүргийн хил: Үндэсний статистикийн хороо, OCHA (2021), geoBoundaries-аар дамжуулан авсан, CC BY 3.0 IGO. Статистикийн
          зориулалттай хил; албан ёсны хилийн тодорхойлолт биш.
        </p>
      </div>

      {selected ? (
        <aside aria-live="polite" aria-atomic="true" className="flex flex-col gap-4 border-t border-line py-5 lg:border-t-0 lg:border-l lg:pl-6">
          <div className="flex items-center justify-between text-caption font-medium">
            <span className="text-fg-muted">{selected.short}</span>
            <span className={selected.projectCount > 0 ? "text-link" : "text-fg-muted"}>{selected.projectCount > 0 ? "Өгөгдөлтэй" : NO_DATA}</span>
          </div>
          <div className="grid gap-1">
            <h3 className="m-0 text-h2">{selected.name} дүүрэг</h3>
            <p className="m-0 text-small text-fg-muted tabular-nums">Улаанбаатар хот · {selected.khorooCount} хороо</p>
          </div>
          {selected.projectCount > 0 ? (
            <>
              <dl className="m-0 grid border-y border-line">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-small text-fg-muted">Төсөл</dt>
                  <dd className="m-0 text-amount-lg tabular-nums">{selected.projectCount}</dd>
                </div>
                {selected.totals.map((t) => (
                  <div key={t.label} className="grid gap-1 border-t border-line py-3">
                    <dt className="text-small text-fg-muted">{t.label}</dt>
                    <dd className="m-0">
                      <Amount value={BigInt(t.amountMnt)} size="lg" compact />
                    </dd>
                  </div>
                ))}
              </dl>
              <NextLink href={selected.href} className={cx(buttonLinkClass("secondary"), "w-full")}>
                Дүүргийн тойм
                <ArrowRight aria-hidden="true" size={16} />
              </NextLink>
            </>
          ) : (
            <p className="m-0 border-y border-line py-4 text-small text-fg-muted">
              Энэ дүүргийн төсөл, тендерийн мэдээлэл хараахан ороогүй. Өгөгдлийг шат дараатай нэмнэ.
            </p>
          )}
          <p className="m-0 mt-auto text-caption text-fg-muted tabular-nums">
            {withData.length} / {districts.length} дүүрэг өгөгдөлтэй
          </p>
        </aside>
      ) : null}
    </div>
  );
}
