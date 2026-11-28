"use client";

/**
 * The national map on the home page: the 21 aimags and the capital, with a
 * panel for the one under the pointer, in focus or chosen from the list
 * (a strip under the map, which takes the page's full column). A unit with data carries a
 * callout, a button on the map that opens its overview: the capital is a few
 * pixels wide at this scale, so the callout is the target. A unit without
 * data says so in the panel and in a name tag at its shape, and goes nowhere.
 * Names are drawn on the map from 1280px, where they are 12px or more; below
 * that the name tag and the list name them.
 */
import { ArrowRight, MapPin } from "lucide-react";
import NextLink from "next/link";
import { type CSSProperties, Fragment, useId, useState } from "react";
import { cx } from "@/lib/cx";
import type { ProvinceMap as ProvinceMapData } from "@/lib/province-map";
import { Amount } from "./amount";
import { buttonLinkClass } from "./button";
import { SelectControl } from "./field";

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

/** Label size in map units; the map is 1152 wide and at least 900px on screen where labels show. */
const FONT = 16;
const NO_DATA = "Өгөгдөл ороогүй";
/** In map units: how far above a shape's centre its callout ends, and how far from the centre the name tag starts. */
const CALLOUT_GAP = 26;
const TAG_GAP = 12;

export function ProvinceMap({ map, provinces }: { map: ProvinceMapData; provinces: MapProvince[] }) {
  const selectId = useId();
  const withData = provinces.filter((p) => p.projectCount > 0);
  // With a few units a callout names each and floats above its shape. With many they would cover one another, so each
  // becomes a small count on its shape; the selected one opens to its name, and the panel beside the map says the rest.
  const dense = withData.length > 4;
  const [selectedSlug, setSelectedSlug] = useState((withData[0] ?? provinces[0])?.slug);
  const selected = provinces.find((p) => p.slug === selectedSlug);
  const bySlug = new Map(provinces.map((p) => [p.slug, p]));
  const first = withData[0];
  // Units with data last, so their larger targets sit above their neighbours.
  const shapes = [...map.provinces].sort((a, b) => (bySlug.get(a.slug)?.projectCount ?? 0) - (bySlug.get(b.slug)?.projectCount ?? 0));
  // A point of the map as a position inside the box the SVG fills.
  const [left, top, width, height] = map.viewBox;
  const across = (x: number) => `${(((x - left) / width) * 100).toFixed(2)}%`;
  const down = (y: number) => `${(((y - top) / height) * 100).toFixed(2)}%`;
  const calloutLine = Math.min(...map.provinces.filter((s) => (bySlug.get(s.slug)?.projectCount ?? 0) > 0).map((s) => s.centre[1] - CALLOUT_GAP));
  const tagged = selected && selected.projectCount === 0 ? map.provinces.find((s) => s.slug === selected.slug) : undefined;
  const tagAbove = tagged !== undefined && tagged.centre[1] < calloutLine;

  return (
    // The map takes the page's full column; the selected unit's panel is a strip under it.
    <div className="grid border-y border-line">
      <div className="grid min-w-0 content-start gap-3 py-4">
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
            <span className="block w-48">
              <SelectControl
                id={selectId}
                value={selectedSlug ?? ""}
                onChange={setSelectedSlug}
                options={provinces.map((p) => ({ value: p.slug, label: p.name }))}
              />
            </span>
          </label>
        </div>
        {/* Below 640px the callouts sit in the space kept above the map, each joined to its shape by a line. */}
        <div className={cx("relative", withData.length > 0 && "mt-12 sm:mt-0")}>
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
              const common = { className: "group cursor-pointer outline-none", onMouseEnter: () => setSelectedSlug(p.slug) };
              // With data: the callout below is the link keyboards and screen readers use; the shape is the pointer's.
              return has ? (
                <NextLink key={s.slug} href={p.href} tabIndex={-1} aria-hidden="true" {...common}>
                  {shape}
                </NextLink>
              ) : (
                <g key={s.slug} tabIndex={0} role="img" aria-label={label} onClick={() => setSelectedSlug(p.slug)} onFocus={() => setSelectedSlug(p.slug)} {...common}>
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
              <g className="hidden fill-fg font-semibold xl:block" fontSize={FONT}>
                {map.provinces.map((s) => {
                  const p = bySlug.get(s.slug);
                  // A unit with data is named by its callout.
                  if (!p || p.projectCount > 0) return null;
                  const [x, y] = s.label;
                  return (
                    <g key={s.slug}>
                      {s.leader ? (
                        <path d={`M${s.centre[0]} ${s.centre[1]}L${x} ${y - 5}`} fill="none" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" className="stroke-fg-muted" />
                      ) : null}
                      {/* A name beside its shape starts at the label point when that is to the right of the shape. */}
                      <text x={x} y={y} textAnchor={s.leader && x > s.centre[0] + 20 ? "start" : "middle"}>
                        {p.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
          {map.provinces.map((s) => {
            const p = bySlug.get(s.slug);
            if (!p || p.projectCount === 0) return null;
            const at = { "--x": across(s.centre[0]), "--y": down(s.centre[1] - CALLOUT_GAP) } as CSSProperties;
            if (dense) {
              const open = s.slug === selectedSlug;
              return (
                <NextLink
                  key={s.slug}
                  href={p.href}
                  aria-label={`${p.label}: ${p.projectCount} төсөл`}
                  onMouseEnter={() => setSelectedSlug(p.slug)}
                  onFocus={() => setSelectedSlug(p.slug)}
                  style={{ left: across(s.centre[0]), top: down(s.centre[1]) }}
                  className={cx(
                    "absolute inline-flex min-h-6 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2 text-caption font-semibold whitespace-nowrap no-underline tabular-nums shadow-sm",
                    open ? "z-(--z-raised) border-fg bg-surface text-fg" : "border-brand-border bg-surface/90 text-link hover:bg-brand-soft",
                  )}
                >
                  {open ? <span>{p.name}</span> : null}
                  <span>{p.projectCount}</span>
                </NextLink>
              );
            }
            return (
              <Fragment key={s.slug}>
                <span aria-hidden="true" style={at} className="pointer-events-none absolute top-0 left-(--x) h-(--y) w-px bg-brand sm:hidden" />
                {/* From 640px: just above the shape, starting at it. */}
                <NextLink
                  href={p.href}
                  onMouseEnter={() => setSelectedSlug(p.slug)}
                  onFocus={() => setSelectedSlug(p.slug)}
                  style={at}
                  className="absolute top-0 left-(--x) z-(--z-raised) inline-flex min-h-11 -translate-x-1/2 -translate-y-full items-center gap-2 rounded-lg border border-brand-border bg-surface px-3 text-small font-semibold whitespace-nowrap text-link no-underline shadow-md hover:bg-brand-soft sm:top-(--y) sm:translate-x-0"
                >
                  <span>
                    {p.name} <span className="font-normal text-fg-muted tabular-nums">· {p.projectCount} төсөл</span>
                  </span>
                  <ArrowRight aria-hidden="true" size={16} />
                </NextLink>
              </Fragment>
            );
          })}
          {tagged && selected ? (
            // The selected unit's name at its shape, from 640px to 1280px: the map draws no names there, and on a
            // phone the panel is right under the map. Above the shape north of the callouts, below it elsewhere, so
            // it stays clear of them; kept inside the map's edges.
            <p
              aria-hidden="true"
              style={{
                left: `clamp(4.5rem, ${across(tagged.centre[0])}, calc(100% - 4.5rem))`,
                top: down(tagged.centre[1] + (tagAbove ? -TAG_GAP : TAG_GAP)),
              }}
              className={cx(
                "pointer-events-none absolute m-0 hidden -translate-x-1/2 justify-items-center rounded-md bg-ink px-2.5 py-1.5 text-caption whitespace-nowrap text-on-ink shadow-md sm:grid xl:hidden",
                tagAbove && "-translate-y-full",
              )}
            >
              <span className="font-semibold">{selected.label}</span>
              <span className="text-on-ink-muted">{NO_DATA}</span>
            </p>
          ) : null}
        </div>
        <p className="m-0 max-w-prose-wide text-caption text-fg-muted">
          Аймгийн хил: Natural Earth, нийтийн өмч. Хялбаршуулсан ерөнхий зураглал; албан ёсны хилийн тодорхойлолт биш.
        </p>
      </div>

      {selected ? (
        <aside
          aria-live="polite"
          aria-atomic="true"
          className="grid gap-x-10 gap-y-4 border-t border-line py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_17rem] lg:items-start"
        >
          <div className="grid content-start gap-3">
            <p className={cx("m-0 text-caption font-medium", selected.projectCount > 0 ? "text-link" : "text-fg-muted")}>
              {selected.projectCount > 0 ? "Өгөгдөлтэй" : NO_DATA}
            </p>
            <div className="grid gap-1">
              <h3 className="m-0 text-h2">{selected.label}</h3>
              <p className="m-0 text-small text-fg-muted">{selected.note}</p>
            </div>
            <p className="m-0 text-caption text-fg-muted tabular-nums">
              {withData.length} / {provinces.length} орон нутаг өгөгдөлтэй
            </p>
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
                {selected.districts.length > 0 ? (
                  <div className="flex items-center justify-between gap-4 border-t border-line py-3">
                    <dt className="text-small text-fg-muted">Өгөгдөлтэй дүүрэг</dt>
                    <dd className="m-0 text-right text-small font-semibold">{selected.districts.map((d) => d.name).join(", ")}</dd>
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
              <p className="m-0 border-y border-line py-4 text-small text-fg-muted">
                Энэ аймгийн төсөл, тендер, гэрээ, санхүүжилтийн мэдээлэл хараахан ороогүй. Өгөгдлийг шат дараатай нэмнэ.
              </p>
              {first ? (
                <NextLink href={first.href} className={cx(buttonLinkClass("secondary"), "w-full lg:col-start-3")}>
                  {first.genitive} өгөгдөл
                  <ArrowRight aria-hidden="true" size={16} />
                </NextLink>
              ) : null}
            </>
          )}
        </aside>
      ) : null}
    </div>
  );
}
