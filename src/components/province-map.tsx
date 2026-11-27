"use client";

/**
 * The national map on the home page: the 21 aimags and the capital, with a
 * panel under it for the one under the pointer, in focus or chosen from the
 * list. A unit with data is a link to its overview; one without says so in
 * the panel and goes nowhere. The capital is a few pixels wide at this
 * scale, so it has a larger invisible target and the list beside the map
 * reaches it too. Names are drawn from 1024px, where they are 12px or more.
 */
import { ArrowRight, MapPin } from "lucide-react";
import NextLink from "next/link";
import { useId, useState } from "react";
import { cx } from "@/lib/cx";
import type { ProvinceMap as ProvinceMapData } from "@/lib/province-map";
import { Amount } from "./amount";
import { buttonLinkClass } from "./button";

export type MapProvince = {
  slug: string;
  /** "Баян-Өлгий аймаг", "Улаанбаатар хот". */
  label: string;
  /** "Баян-Өлгий аймгийн", "Улаанбаатар хотын". */
  genitive: string;
  /** The bare name, for the map. */
  name: string;
  /** One line under the name: the aimag's centre, or what the capital is made of. */
  note: string;
  projectCount: number;
  /** The unit's overview; only read when it has projects. */
  href: string;
  /** Total budgeted cost per budget level, never added together; amountMnt is a digit string. */
  totals: { label: string; amountMnt: string }[];
  /** The districts inside it that have data. */
  districts: { name: string; href: string }[];
};

/** Label size in map units; the map is about 1150 wide and at least 975px on screen where labels show. */
const FONT = 15;
const NO_DATA = "Өгөгдөл ороогүй";

export function ProvinceMap({ map, provinces }: { map: ProvinceMapData; provinces: MapProvince[] }) {
  const selectId = useId();
  const withData = provinces.filter((p) => p.projectCount > 0);
  const [selectedSlug, setSelectedSlug] = useState((withData[0] ?? provinces[0])?.slug);
  const selected = provinces.find((p) => p.slug === selectedSlug);
  const bySlug = new Map(provinces.map((p) => [p.slug, p]));
  const first = withData[0];
  // Units with data last, so their larger targets sit above their neighbours.
  const shapes = [...map.provinces].sort((a, b) => (bySlug.get(a.slug)?.projectCount ?? 0) - (bySlug.get(b.slug)?.projectCount ?? 0));

  return (
    <div className="grid border-y border-line">
      <div className="grid min-w-0 gap-3 py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-caption">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <MapPin aria-hidden="true" size={14} className="text-link" /> Монгол улс
            </span>
            <span className="inline-flex items-center gap-1.5 text-fg-muted">
              <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-brand" /> Өгөгдөлтэй
            </span>
            <span className="inline-flex items-center gap-1.5 text-fg-muted">
              <span aria-hidden="true" className="size-2.5 rounded-[2px] border border-line-strong bg-surface-muted" /> {NO_DATA}
            </span>
          </span>
          <label htmlFor={selectId} className="flex items-center gap-2 text-small text-fg-muted">
            Аймаг, хот
            <select
              id={selectId}
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="min-h-11 max-w-48 cursor-pointer rounded-md border border-line-strong bg-surface px-3 font-[inherit] text-small font-semibold text-fg"
            >
              {provinces.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <svg viewBox={map.viewBox.join(" ")} role="group" aria-label="Монгол улсын 21 аймаг, нийслэлийн газрын зураг" className="block h-auto w-full">
          {shapes.map((s) => {
            const p = bySlug.get(s.slug);
            if (!p) return null;
            const has = p.projectCount > 0;
            const label = `${p.label}: ${has ? `${p.projectCount} төсөл` : NO_DATA.toLocaleLowerCase("mn")}`;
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
                {/* A shape too small to hit gets a larger, invisible target around its centre. */}
                {s.leader ? <circle cx={s.centre[0]} cy={s.centre[1]} r={16} fill="transparent" /> : null}
              </>
            );
            const common = {
              "aria-label": label,
              className: "group cursor-pointer outline-none",
              onMouseEnter: () => setSelectedSlug(p.slug),
              onFocus: () => setSelectedSlug(p.slug),
            };
            return has ? (
              <NextLink key={s.slug} href={p.href} {...common}>
                {shape}
              </NextLink>
            ) : (
              <g key={s.slug} tabIndex={0} role="img" onClick={() => setSelectedSlug(p.slug)} {...common}>
                {shape}
              </g>
            );
          })}
          {/* Above every shape, so a neighbour never covers an outline or a label. */}
          <g aria-hidden="true" className="pointer-events-none">
            {map.provinces
              .filter((s) => s.slug === selectedSlug)
              .map((s) => (
                <path key={s.slug} d={s.path} fill="none" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-fg" />
              ))}
            <g className="hidden font-semibold lg:block" fontSize={FONT}>
              {map.provinces.map((s) => {
                const p = bySlug.get(s.slug);
                if (!p) return null;
                const has = p.projectCount > 0;
                const [x, y] = s.label;
                // A name beside its shape starts at the label point when that is to the right of the shape.
                const anchor = s.leader && x > s.centre[0] + 20 ? "start" : "middle";
                return (
                  <g key={s.slug}>
                    {s.leader ? (
                      <path d={`M${s.centre[0]} ${s.centre[1]}L${x} ${y - 5}`} fill="none" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" className="stroke-fg-muted" />
                    ) : null}
                    <text x={x} y={y} textAnchor={anchor} className={has && !s.leader ? "fill-on-brand" : "fill-fg"}>
                      {p.name}
                    </text>
                    {has ? (
                      <text x={x} y={y + 19} textAnchor={anchor} className={cx("tabular-nums", s.leader ? "fill-link" : "fill-on-brand")}>
                        {p.projectCount} төсөл
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
        <p className="m-0 max-w-[80ch] text-caption text-fg-muted">
          Аймгийн хил: Natural Earth, нийтийн өмч. Хялбаршуулсан ерөнхий зураглал; албан ёсны хилийн тодорхойлолт биш.
        </p>
      </div>

      {selected ? (
        <aside aria-live="polite" aria-atomic="true" className="grid gap-x-10 gap-y-5 border-t border-line py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div className="grid gap-1">
            <p className={cx("m-0 text-caption font-medium", selected.projectCount > 0 ? "text-link" : "text-fg-muted")}>
              {selected.projectCount > 0 ? "Өгөгдөлтэй" : NO_DATA}
            </p>
            <h3 className="m-0 text-h2">{selected.label}</h3>
            <p className="m-0 text-small text-fg-muted">{selected.note}</p>
          </div>
          {selected.projectCount > 0 ? (
            <>
              <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3 border-l-2 border-brand-border pl-5">
                <div className="grid gap-1">
                  <dt className="text-small text-fg-muted">Төсөл</dt>
                  <dd className="m-0 text-amount-lg tabular-nums">{selected.projectCount}</dd>
                </div>
                {selected.totals.map((t) => (
                  <div key={t.label} className="grid gap-1">
                    <dt className="text-small text-fg-muted">{t.label}</dt>
                    <dd className="m-0">
                      <Amount value={BigInt(t.amountMnt)} size="lg" compact />
                    </dd>
                  </div>
                ))}
                {selected.districts.length > 0 ? (
                  <div className="grid basis-full gap-1">
                    <dt className="text-small text-fg-muted">Өгөгдөлтэй дүүрэг</dt>
                    <dd className="m-0 text-small font-semibold">{selected.districts.map((d) => d.name).join(", ")}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="grid gap-2">
                <NextLink href={selected.href} className={cx(buttonLinkClass("primary"), "w-full")}>
                  {selected.genitive} тойм
                  <ArrowRight aria-hidden="true" size={16} />
                </NextLink>
                {selected.districts.length === 1 ? (
                  <NextLink href={selected.districts[0]!.href} className={cx(buttonLinkClass("secondary"), "w-full")}>
                    {selected.districts[0]!.name} дүүрэг
                    <ArrowRight aria-hidden="true" size={16} />
                  </NextLink>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <p className="m-0 text-small text-fg-muted">
                Энэ аймгийн төсөл, тендер, гэрээ, санхүүжилтийн мэдээлэл хараахан ороогүй. Өгөгдлийг шат дараатай нэмнэ.
              </p>
              {first ? (
                <NextLink href={first.href} className={cx(buttonLinkClass("secondary"), "w-full")}>
                  {first.genitive} өгөгдөл
                  <ArrowRight aria-hidden="true" size={16} />
                </NextLink>
              ) : null}
            </>
          )}
          <p className="m-0 text-caption text-fg-muted tabular-nums lg:col-span-3">
            {withData.length} / {provinces.length} орон нутаг өгөгдөлтэй
          </p>
        </aside>
      ) : null}
    </div>
  );
}
