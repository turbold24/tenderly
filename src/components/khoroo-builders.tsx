"use client";

/**
 * Who builds where, drawn over the khoroo map: a circle per company that won
 * work in the district, tied by a line to every khoroo it won in. A khoroo
 * stays where it is on the map; a company floats to the middle of its
 * khoroos, so one that works across the district ends up between them with
 * its lines fanned out, and one that works in a single khoroo sits on it.
 *
 * Pointing at a company lights up its khoroos, and pointing at a khoroo its
 * companies; the strip below says which. A click opens the company's page, or
 * the khoroo's project list further down this page.
 *
 * The map opens on the dense centre of the district (the whole of it, where
 * no khoroo is left out). It is zoomed with the
 * buttons, two fingers, or the wheel while Ctrl or ⌘ is held, and moved by
 * dragging; zooming out shows the whole district. Circles and names keep
 * their size, so zooming in spreads them apart.
 *
 * The drawing is hidden from assistive technology: the lists on the page carry
 * the projects of every khoroo, and the caption says what the drawing shows.
 */
import { forceCollide, forceLink, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { Locate, Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import type { BuilderCompany, KhorooBuilders as Builders } from "@/lib/data/khoroo-builders";
import type { KhorooMap } from "@/lib/khoroo";
import { card } from "./card";
import { SEGMENTED_ITEM, SEGMENTED_LIST } from "./segmented-control";

/** The part of the map in the box: its top-left corner and width, in map units. The height follows from the box. */
type View = { x: number; y: number; w: number };
type Active = { kind: "company"; id: string } | { kind: "khoroo"; number: number } | null;
type Node = SimulationNodeDatum & { id: string; r: number };

/** How far past the opening view the map can be enlarged. */
const MAX_ZOOM = 8;
const ZOOM_STEP = 1.6;
const CLICK_SLOP = 4;
const LABEL_MAX = 24;
/** Above this many companies the drawing opens on those that won in more than one khoroo. */
const CROWDED = 90;

const radius = (c: BuilderCompany) => Math.min(14, 3.5 + 2.4 * Math.sqrt(c.projectCount));
const short = (name: string) => (name.length > LABEL_MAX ? `${name.slice(0, LABEL_MAX - 1).trimEnd()}…` : name);

export function KhorooBuilders({ map, outer, data, heading, children }: {
  /** The whole district's outlines. */
  map: KhorooMap;
  /** The khoroos left out of the opening view: far larger than the rest. */
  outer: number[];
  data: Builders;
  heading: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const [view, setViewState] = useState<View | null>(null);
  const latest = useRef<View | null>(null);
  const [active, setActive] = useState<Active>(null);
  const [, setTick] = useState(0);
  const places = useRef(new Map<string, Node>());
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; w: number; mx: number; my: number } | null>(null);
  const pan = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);
  /** The node a finger last tapped: its first tap names it, the second opens it. */
  const tapped = useRef<string | null>(null);
  const glide = useRef(0);

  const several = data.companies.filter((c) => c.khoroos.length > 1);
  const canFilter = several.length > 0 && several.length < data.companies.length;
  const [everything, setEverything] = useState(data.companies.length <= CROWDED);
  const severalOnly = canFilter && !everything;

  const graph = useMemo(() => {
    const companies = severalOnly ? data.companies.filter((c) => c.khoroos.length > 1) : data.companies;
    const ids = new Set(companies.map((c) => c.id));
    const links = data.links.filter((l) => ids.has(l.company));
    const companiesOf = new Map<number, Set<string>>();
    for (const l of links) {
      let set = companiesOf.get(l.khoroo);
      if (!set) companiesOf.set(l.khoroo, (set = new Set()));
      set.add(l.company);
    }
    return { companies, links, companiesOf };
  }, [data, severalOnly]);

  const anchors = useMemo(() => new Map(map.shapes.map((s) => [s.number, s])), [map]);
  const khorooOf = useMemo(() => new Map(data.khoroos.map((k) => [k.number, k])), [data]);

  const narrow = width < 640;
  const height = narrow ? 420 : 580;
  const aspect = width === 0 ? 1 : height / width;

  // Two framings with the box's proportions: the opening one on the centre, and the whole district, which is also as far as the map zooms out.
  const frames = useMemo(() => {
    const fit = (shapes: typeof map.shapes, pad: number): View & { h: number } => {
      const x0 = Math.min(...shapes.map((s) => s.labelX - s.width / 2));
      const x1 = Math.max(...shapes.map((s) => s.labelX + s.width / 2));
      const y0 = Math.min(...shapes.map((s) => s.labelY - s.height / 2));
      const y1 = Math.max(...shapes.map((s) => s.labelY + s.height / 2));
      const w = Math.max(x1 - x0, (y1 - y0) / aspect) * (1 + pad);
      return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w * aspect) / 2, w, h: w * aspect };
    };
    const centre = map.shapes.filter((s) => !outer.includes(s.number));
    return { home: fit(centre.length > 0 ? centre : map.shapes, 0.06), full: fit(map.shapes, 0.04) };
  }, [map, outer, aspect]);

  const within = (v: View): View => {
    const { home, full } = frames;
    const w = Math.max(home.w / MAX_ZOOM, Math.min(full.w, v.w));
    return { w, x: Math.max(full.x, Math.min(full.x + full.w - w, v.x)), y: Math.max(full.y, Math.min(full.y + full.h - w * aspect, v.y)) };
  };
  const setView = useRef((_v: View) => {});
  setView.current = (v) => {
    latest.current = within(v);
    setViewState(latest.current);
  };
  /** Zooms by `factor`, keeping what is under the point (px, py) of the box where it is. */
  const zoomAt = useRef((_factor: number, _px: number, _py: number) => {});
  zoomAt.current = (factor, px, py) => {
    const v = latest.current;
    if (!v || width === 0) return;
    const w = within({ ...v, w: v.w / factor }).w;
    setView.current({ w, x: v.x + (px * v.w) / width - (px * w) / width, y: v.y + (py * v.w) / width - (py * w) / width });
  };
  /** A button: glides to a view. */
  const glideTo = (to: View) => {
    cancelAnimationFrame(glide.current);
    const from = latest.current;
    const target = within(to);
    if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView.current(target);
      return;
    }
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / 200);
      const e = 1 - (1 - t) ** 3;
      setView.current({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e });
      if (t < 1) glide.current = requestAnimationFrame(frame);
    };
    glide.current = requestAnimationFrame(frame);
  };
  const zoomBy = (factor: number) => {
    const v = latest.current;
    if (!v) return;
    const w = within({ ...v, w: v.w / factor }).w;
    glideTo({ w, x: v.x + (v.w - w) / 2, y: v.y + ((v.w - w) * aspect) / 2 });
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A new box starts from the opening view.
  useEffect(() => {
    if (width === 0) return;
    cancelAnimationFrame(glide.current);
    setView.current(frames.home);
  }, [width, frames]);

  // The layout, in map units. A khoroo is held at its place; a company is pulled to each of its khoroos alike and kept off the others.
  useEffect(() => {
    if (width === 0) return;
    // Map units per pixel in the opening view: sizes below are meant in its pixels.
    const unit = frames.home.w / width;
    const held: Node[] = [...graph.companiesOf.keys()].flatMap((number) => {
      const s = anchors.get(number);
      return s ? [{ id: `k:${number}`, r: 11, x: s.labelX, y: s.labelY, fx: s.labelX, fy: s.labelY }] : [];
    });
    const heldById = new Map(held.map((n) => [n.id, n]));
    const free: Node[] = graph.companies.map((c, i) => {
      const before = places.current.get(c.id);
      const to = c.khoroos.flatMap((k) => heldById.get(`k:${k}`) ?? []);
      const angle = i * 2.399963;
      return {
        id: c.id,
        r: radius(c),
        x: before?.x ?? to.reduce((sum, n) => sum + n.x!, 0) / Math.max(1, to.length) + 12 * unit * Math.cos(angle),
        y: before?.y ?? to.reduce((sum, n) => sum + n.y!, 0) / Math.max(1, to.length) + 12 * unit * Math.sin(angle),
      };
    });
    const freeById = new Map(free.map((n) => [n.id, n]));
    const links: SimulationLinkDatum<Node>[] = graph.links.flatMap((l) => {
      const source = freeById.get(l.company);
      const target = heldById.get(`k:${l.khoroo}`);
      return source && target ? [{ source, target }] : [];
    });
    places.current = freeById;
    const simulation = forceSimulation<Node>([...held, ...free])
      .force("link", forceLink<Node, SimulationLinkDatum<Node>>(links).distance(0).strength(0.35))
      .force("collide", forceCollide<Node>((n) => (n.r + 2.5) * unit).iterations(2))
      .alphaDecay(0.04);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      simulation.stop();
      simulation.tick(200);
    } else {
      simulation.on("tick", () => setTick((t) => t + 1));
    }
    setTick((t) => t + 1);
    return () => void simulation.stop();
  }, [graph, anchors, width, frames]);

  // The wheel and two-finger gestures. Native listeners: React's are passive, and these must be able to stop the page from zooming or scrolling.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const at = (e: { clientX: number; clientY: number }) => {
      const box = el.getBoundingClientRect();
      return [e.clientX - box.left, e.clientY - box.top] as const;
    };
    // Ctrl or ⌘ with the wheel; a trackpad pinch arrives as the same event. The plain wheel scrolls the page.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = Math.max(-50, Math.min(50, e.deltaY * (e.deltaMode === 1 ? 16 : 1)));
      zoomAt.current(Math.exp(-delta * 0.01), ...at(e));
    };
    // Two fingers belong to the map; one finger scrolls the page.
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && e.cancelable) e.preventDefault();
    };
    // Safari reports a trackpad pinch as gesture events.
    let last = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      last = 1;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      zoomAt.current(g.scale / last, ...at(g));
      last = g.scale;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
      cancelAnimationFrame(glide.current);
    };
  }, []);

  const point = (e: ReactPointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    cancelAnimationFrame(glide.current);
    const v = latest.current;
    if (!v) return;
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, point(e));
      if (touches.current.size !== 2) return;
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const upp = v.w / width;
      pinch.current = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), w: v.w, mx: v.x + ((a.x + b.x) / 2) * upp, my: v.y + ((a.y + b.y) / 2) * upp };
      return;
    }
    if (e.button !== 0 || (e.target as Element).closest("[data-node]")) return;
    pan.current = { ...point(e), view: v, moved: false };
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, point(e));
      const p = pinch.current;
      if (!p || touches.current.size < 2) return;
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const w = within({ x: 0, y: 0, w: (p.w * p.dist) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }).w;
      // What was between the fingers stays between them.
      setView.current({ w, x: p.mx - (((a.x + b.x) / 2) * w) / width, y: p.my - (((a.y + b.y) / 2) * w) / width });
      return;
    }
    const p = pan.current;
    if (!p) return;
    const at = point(e);
    if (!p.moved && Math.hypot(at.x - p.x, at.y - p.y) < CLICK_SLOP) return;
    if (!p.moved) {
      p.moved = true;
      // Captured only now: a capture from the start would take the click away from a khoroo.
      e.currentTarget.setPointerCapture(e.pointerId);
      setActive(null);
    }
    const upp = p.view.w / width;
    setView.current({ w: p.view.w, x: p.view.x - (at.x - p.x) * upp, y: p.view.y - (at.y - p.y) * upp });
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.delete(e.pointerId) && touches.current.size < 2) pinch.current = null;
    const p = pan.current;
    if (!p) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // Kept until the click that follows a drag has been swallowed.
    if (!p.moved) pan.current = null;
  };
  /** True when the click should do nothing: it ends a drag, or it is a finger's first tap on this node. */
  const swallow = (e: ReactMouseEvent, key: string, to: Active) => {
    const dragged = pan.current?.moved ?? false;
    pan.current = null;
    if (dragged) return true;
    if ((e.nativeEvent as PointerEvent).pointerType !== "touch" || tapped.current === key) return false;
    tapped.current = key;
    setActive(to);
    return true;
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") zoomBy(ZOOM_STEP);
    else if (e.key === "-") zoomBy(1 / ZOOM_STEP);
    else if (e.key === "0") glideTo(frames.home);
    else return;
    e.preventDefault();
  };

  const activeCompany = active?.kind === "company" ? graph.companies.find((c) => c.id === active.id) : undefined;
  const activeKhoroo = active?.kind === "khoroo" ? active.number : null;
  const litKhoroo = (n: number) => (activeCompany ? activeCompany.khoroos.includes(n) : activeKhoroo === n);
  const litCompany = (c: BuilderCompany) => (activeCompany ? activeCompany.id === c.id : activeKhoroo !== null ? c.khoroos.includes(activeKhoroo) : true);
  const dim = active !== null && (activeCompany !== undefined || activeKhoroo !== null);

  // Map units per pixel now, and how far in the view is against the opening one.
  const upp = view && width > 0 ? view.w / width : 1;
  const zoom = view ? frames.home.w / view.w : 1;
  const named = (c: BuilderCompany) => {
    if (dim) return litCompany(c);
    if (zoom >= 3) return true;
    if (c.slug === null) return false;
    return zoom >= 1.5 || c.khoroos.length >= 3;
  };
  const atHome = view !== null && Math.abs(view.w - frames.home.w) < 0.5 && Math.abs(view.x - frames.home.x) < 0.5 && Math.abs(view.y - frames.home.y) < 0.5;
  const placedCompanies = graph.companies.filter((c) => places.current.has(c.id));

  return (
    <figure className={card("m-0 grid gap-3", { pad: "md" })}>
      <figcaption className="grid gap-1">
        <h2 id="builders" className="m-0 text-h3">
          {heading}
        </h2>
        <div className="grid max-w-prose-wide gap-1 text-small text-fg-muted">{children}</div>
      </figcaption>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="m-0 text-small text-fg-muted">
          {graph.companies.length} компани, {graph.companiesOf.size} хороо, {graph.links.length} холбоос
          {severalOnly ? ` · нэг л хороонд ажилласан ${data.companies.length - several.length} компанийг нуусан` : ""}
        </p>
        {canFilter ? (
          <div role="group" aria-label="Компанийн хүрээ" className={SEGMENTED_LIST}>
            <button type="button" aria-pressed={severalOnly} onClick={() => setEverything(false)} className={SEGMENTED_ITEM}>
              Олон хороонд
            </button>
            <button type="button" aria-pressed={!severalOnly} onClick={() => setEverything(true)} className={SEGMENTED_ITEM}>
              Бүгд
            </button>
          </div>
        ) : null}
      </div>

      <div ref={wrap} tabIndex={-1} onKeyDown={onKey} className="relative overflow-hidden rounded-lg border border-line bg-surface-muted outline-none" style={{ height }}>
        {view && width > 0 ? (
          <svg
            ref={svg}
            width={width}
            height={height}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.w * aspect}`}
            aria-hidden="true"
            className="block cursor-grab touch-pan-y select-none active:cursor-grabbing"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => (pan.current?.moved ? undefined : setActive(null))}
            onClick={(e) => {
              if (e.target !== e.currentTarget) return;
              pan.current = null;
              tapped.current = null;
              setActive(null);
            }}
          >
            {map.shapes.map((s) => {
              const built = graph.companiesOf.has(s.number);
              return (
                <a
                  key={s.number}
                  href={`#khoroo-${s.number}`}
                  tabIndex={-1}
                  className="outline-none"
                  onPointerEnter={(e) => (e.pointerType === "touch" || pan.current?.moved ? undefined : setActive({ kind: "khoroo", number: s.number }))}
                  onClick={(e) => (swallow(e, `k:${s.number}`, { kind: "khoroo", number: s.number }) ? e.preventDefault() : undefined)}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <path
                    d={s.path}
                    fillRule="evenodd"
                    strokeWidth={litKhoroo(s.number) ? 2 : 1}
                    vectorEffect="non-scaling-stroke"
                    className={cx("cursor-pointer transition-[fill] duration-150", litKhoroo(s.number) ? "fill-teal-200 stroke-fg" : built ? "fill-surface stroke-line-strong" : "fill-surface-muted stroke-line-strong")}
                  />
                </a>
              );
            })}
            <g strokeLinecap="round" className="pointer-events-none">
              {graph.links.map((l) => {
                const from = places.current.get(l.company);
                const to = anchors.get(l.khoroo);
                if (!from || !to) return null;
                const lit = !dim || (activeCompany ? activeCompany.id === l.company : activeKhoroo === l.khoroo);
                return (
                  <line
                    key={`${l.company}|${l.khoroo}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.labelX}
                    y2={to.labelY}
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={Math.min(4, 1 + 0.75 * (l.projectCount - 1))}
                    className={cx("stroke-brand transition-opacity duration-150", lit ? (dim ? "opacity-90" : "opacity-45") : "opacity-10")}
                  />
                );
              })}
            </g>
            {map.shapes.map((s) => {
              // A number where it fits its khoroo, and on every khoroo something was won in.
              const fits = s.width / upp >= 20 && s.height / upp >= 16;
              if (!fits && !graph.companiesOf.has(s.number)) return null;
              return (
                <text
                  key={s.number}
                  x={s.labelX}
                  y={s.labelY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11 * upp}
                  strokeWidth={3 * upp}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                  className={cx("pointer-events-none tabular-nums", litKhoroo(s.number) ? "fill-fg stroke-teal-200 font-semibold" : graph.companiesOf.has(s.number) ? "fill-fg stroke-surface font-semibold" : "fill-fg-muted stroke-surface-muted")}
                >
                  {s.number}
                </text>
              );
            })}
            {placedCompanies.map((c) => {
              const at = places.current.get(c.id)!;
              const r = radius(c);
              const href = c.slug === null ? null : `/niiluulegch/${c.slug}`;
              const shape = (
                <>
                  <circle r={Math.max(r + 4, 12)} fill="transparent" />
                  {c.fired ? <circle r={r + 3.5} className="fill-none stroke-fg" strokeWidth={1.5} /> : null}
                  <circle r={r} className={c.slug === null ? "fill-surface stroke-brand" : "fill-brand stroke-surface"} strokeWidth={1.5} />
                </>
              );
              return (
                <g
                  key={c.id}
                  data-node=""
                  transform={`translate(${at.x} ${at.y}) scale(${upp})`}
                  className={cx("transition-opacity duration-150", href !== null ? "cursor-pointer" : "cursor-default", dim && !litCompany(c) && "opacity-20")}
                  onPointerEnter={(e) => (e.pointerType === "touch" || pan.current?.moved ? undefined : setActive({ kind: "company", id: c.id }))}
                  onClick={(e) => {
                    const stop = swallow(e, c.id, { kind: "company", id: c.id });
                    if (stop || href === null) {
                      e.preventDefault();
                      return;
                    }
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    router.push(href);
                  }}
                  onDragStart={(e) => e.preventDefault()}
                >
                  {href !== null ? (
                    <a href={href} tabIndex={-1} className="outline-none">
                      {shape}
                    </a>
                  ) : (
                    shape
                  )}
                </g>
              );
            })}
            {/* Names last, so no circle covers one. */}
            {placedCompanies.filter(named).map((c) => {
              const at = places.current.get(c.id)!;
              return (
                <text
                  key={c.id}
                  transform={`translate(${at.x} ${at.y}) scale(${upp})`}
                  y={-radius(c) - 6}
                  textAnchor="middle"
                  className={cx("pointer-events-none fill-fg stroke-surface-muted text-[11px]", activeCompany?.id === c.id && "font-semibold")}
                  strokeWidth={3}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                >
                  {short(c.name)}
                </text>
              );
            })}
          </svg>
        ) : null}
        {view ? (
          <div role="group" aria-label="Томруулалт" className="absolute right-2 bottom-2 flex overflow-hidden rounded-md border border-line bg-surface shadow-card">
            <ZoomButton label="Жижигрүүлэх" disabled={view.w >= frames.full.w - 0.5} onClick={() => zoomBy(1 / ZOOM_STEP)}>
              <Minus aria-hidden="true" size={18} />
            </ZoomButton>
            <ZoomButton label="Томруулах" disabled={view.w <= frames.home.w / MAX_ZOOM + 0.01} onClick={() => zoomBy(ZOOM_STEP)}>
              <Plus aria-hidden="true" size={18} />
            </ZoomButton>
            <ZoomButton label="Төвийн хэсэг рүү буцах" disabled={atHome} onClick={() => glideTo(frames.home)}>
              <Locate aria-hidden="true" size={18} />
            </ZoomButton>
          </div>
        ) : null}
      </div>

      <p aria-hidden="true" className="m-0 min-h-10 text-small sm:min-h-5">
        {activeCompany ? (
          <>
            <span className="font-semibold text-fg">{activeCompany.name}</span>
            <span className="text-fg-muted">
              {" "}
              · {activeCompany.slug === null ? "Компани (нэр нь бүртгэгдээгүй)" : "Компани"} · Шалгарсан төсөл, тендер: {activeCompany.projectCount} · Хороо:{" "}
              {activeCompany.khoroos.join(", ")}
              {activeCompany.fired ? " · «Анхаарал шаардсан» дохиотой" : ""}
            </span>
          </>
        ) : activeKhoroo !== null ? (
          <>
            <span className="font-semibold text-fg">{activeKhoroo}-р хороо</span>
            <span className="text-fg-muted">
              {" "}
              · Шалгаруулсан төсөл, тендер: {khorooOf.get(activeKhoroo)?.projectCount ?? 0} · Компани: {graph.companiesOf.get(activeKhoroo)?.size ?? 0}
            </span>
          </>
        ) : (
          <span className="text-fg-muted">
            Компани эсвэл хороон дээр заахад холбоо нь тодорно. {outer.length > 0 ? `Захын ${outer.length} том хороог харахын тулд жижигрүүлнэ. ` : ""}Товчоор, хоёр хуруугаар эсвэл Ctrl дараад гүйлгэж
            томруулна, чирж зөөнө.
          </span>
        )}
      </p>

      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small text-fg-muted">
        <Key label="Шалгарсан буюу гэрээтэй компани (том нь олон төсөлтэй)">
          <circle cx={9} cy={7} r={5} className="fill-brand" />
        </Key>
        {graph.companies.some((c) => c.slug === null) ? (
          <Key label="Нэр нь бүртгэгдээгүй компани">
            <circle cx={9} cy={7} r={4.25} className="fill-surface stroke-brand" strokeWidth={1.5} />
          </Key>
        ) : null}
        <Key label="Тухайн хороонд шалгарсан">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-brand opacity-60" strokeWidth={2} strokeLinecap="round" />
        </Key>
        <Key label="Шалгаруулалттай хороо">
          <rect x={3} y={2} width={12} height={10} rx={1.5} className="fill-surface stroke-line-strong" strokeWidth={1} />
        </Key>
        {graph.companies.some((c) => c.fired !== null) ? (
          <Key label="«Анхаарал шаардсан» дохиотой">
            <circle cx={9} cy={7} r={3} className="fill-brand" />
            <circle cx={9} cy={7} r={5.75} className="fill-none stroke-fg" strokeWidth={1.25} />
          </Key>
        ) : null}
      </ul>
    </figure>
  );
}

function ZoomButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 cursor-pointer place-items-center border-0 border-l border-line bg-transparent text-fg first:border-l-0 hover:bg-surface-muted disabled:cursor-default disabled:text-fg-muted disabled:opacity-50 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function Key({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <svg width={18} height={14} viewBox="0 0 18 14" className="shrink-0">
        {children}
      </svg>
      {label}
    </li>
  );
}
