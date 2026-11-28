"use client";

/**
 * Signal clusters as a force-directed graph: a circle per project, a diamond
 * per signal rule, a line where the rule fired on the project. Projects with
 * the same signals are pulled to the same rules, so they end up side by side.
 *
 * A rule that fired on most projects (a hub, see lib/data/signal-clusters.ts)
 * is drawn without its lines: they would cover everything else. The number in
 * every diamond says how many projects the rule fired on, and pointing at it
 * lights them up, lines or no lines. The projects with no other signal gather
 * around the hub.
 *
 * Pointing at a node lights up its neighbours and describes it in the strip
 * below; a click opens the project's page, or the rule in the methodology; a
 * node can be dragged.
 *
 * The picture is enlarged and moved as in bid-network.tsx, and the handling is
 * copied from there: with the buttons, with two fingers, or with the wheel
 * while Ctrl or ⌘ is held (the plain wheel and one finger scroll the page).
 * Enlarged, it is moved by dragging its background.
 *
 * The drawing is hidden from assistive technology: every project's page lists
 * its signals, and the caption says what the graph shows.
 */
import { type Simulation, type SimulationLinkDatum, type SimulationNodeDatum, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import { useRouter } from "next/navigation";
import { type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { SignalCategory } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import type { ClusterProject, ClusterRule, SignalClusters as SignalClustersData } from "@/lib/data/signal-clusters";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { card } from "./card";
import { SEGMENTED_ITEM, SEGMENTED_LIST } from "./segmented-control";

type Datum = ClusterProject | ClusterRule;
type Node = SimulationNodeDatum & { id: string; r: number; data: Datum };
type Link = SimulationLinkDatum<Node> & { source: Node; target: Node; drawn: boolean };

const PAD = 14;
const PROJECT_R = 5;
/** A drag shorter than this many pixels is a click. */
const CLICK_SLOP = 4;
const LABEL_MAX = 26;
/** Above this many nodes the graph opens without the projects that have no drawn line. */
const CROWDED = 150;
const MAX_ZOOM = 6;
/** One press of a zoom button. */
const ZOOM_STEP = 1.6;
const zoomWithin = (k: number) => Math.max(1, Math.min(MAX_ZOOM, k));

/** Half the diamond's diagonal: room for the count, and larger for a rule seen more. */
const ruleRadius = (r: ClusterRule) => Math.min(24, 9 + 1.5 * Math.sqrt(r.projectCount));
const hrefOf = (d: Datum) => (d.kind === "project" ? `/tusul/${d.slug}` : `/argachlal#${d.ruleId}`);
const short = (name: string) => (name.length > LABEL_MAX ? `${name.slice(0, LABEL_MAX - 1).trimEnd()}…` : name);
const diamond = (r: number) => `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`;

/** The category is told apart by the line as well as the colour: a missing-data rule is dashed, as its badge is. */
const RULE_CLASS: Record<SignalCategory, string> = {
  ATTENTION: "fill-attention-bg stroke-attention-text",
  DATA_GAP: "fill-data-gap-bg stroke-data-gap-text",
};
const COUNT_CLASS: Record<SignalCategory, string> = { ATTENTION: "fill-attention-text", DATA_GAP: "fill-data-gap-text" };
const dashOf = (category: SignalCategory) => (STATES[category].borderStyle === "dashed" ? "4 2.5" : undefined);

function describe(d: Datum): string {
  if (d.kind === "rule") {
    const parts = [`«${STATES[d.category].label}» дохио`, `${d.projectCount} төсөлд илэрсэн`];
    if (d.hub) parts.push("олон төсөлд илэрсэн тул шугамыг нь зураагүй");
    return parts.join(" · ");
  }
  const total = SIGNAL_CATEGORIES.reduce((sum, c) => sum + d.fired[c], 0);
  return ["Төсөл", `Илэрсэн дохио: ${total}`, ...SIGNAL_CATEGORIES.filter((c) => d.fired[c] > 0).map((c) => `${STATES[c].label}: ${d.fired[c]}`)].join(" · ");
}

export function SignalClusters({ data, heading, children }: { data: SignalClustersData; heading: string; children: ReactNode }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sim = useRef<Simulation<Node, Link> | null>(null);
  const drag = useRef<{ node: Node; x: number; y: number; moved: boolean; wasActive: boolean } | null>(null);
  const centre = useRef<{ x: number; y: number } | null>(null);
  // The drawn elements by id. The simulation moves them directly (see `paint`): a re-render per tick is too slow for a large graph.
  const els = useRef({ nodes: new Map<string, SVGGElement>(), lines: new Map<string, SVGLineElement>(), labels: new Map<string, SVGTextElement>() });
  // The view: a layout point p is drawn at p * k + (x, y). Kept in a ref and applied by `paint`, like the positions.
  const view = useRef({ k: 1, x: 0, y: 0 });
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; k: number; lx: number; ly: number } | null>(null);
  const pan = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const glide = useRef(0);
  // What a render needs to know of the zoom: how many names to show, and which button has nothing left to do.
  const [tier, setTier] = useState(0);
  const [edge, setEdge] = useState<"min" | "max" | null>("min");
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<string | null>(null);

  // Every node and link, built once per dataset. The simulation moves these objects.
  const all = useMemo(() => {
    const nodes: Node[] = [...data.rules.map((d) => ({ id: d.id, r: ruleRadius(d), data: d as Datum })), ...data.projects.map((d) => ({ id: d.id, r: PROJECT_R, data: d as Datum }))];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: Link[] = data.links.flatMap((l) => {
      const source = byId.get(l.source);
      const target = byId.get(l.target);
      return source && target ? [{ source, target, drawn: l.drawn }] : [];
    });
    return { nodes, links };
  }, [data]);

  // A project with no drawn line says nothing the hub's count does not: a crowded graph opens without them.
  const loose = (n: Node) => n.data.kind === "project" && n.data.loose;
  const looseCount = all.nodes.filter(loose).length;
  const canFilter = looseCount > 0 && looseCount < data.projects.length;
  const [everything, setEverything] = useState(all.nodes.length <= CROWDED);
  const linkedOnly = canFilter && !everything;

  const graph = useMemo(() => {
    const nodes = linkedOnly ? all.nodes.filter((n) => !loose(n)) : all.nodes;
    const shown = new Set(nodes);
    const links = linkedOnly ? all.links.filter((l) => shown.has(l.source)) : all.links;
    const near = new Map<string, Set<string>>(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) {
      near.get(l.source.id)!.add(l.target.id);
      near.get(l.target.id)!.add(l.source.id);
    }
    // What the layout pulls on: the drawn lines, and a hub's hold on the projects that have nothing else.
    const springs = links.filter((l) => l.drawn || loose(l.source));
    return { nodes, links, drawn: links.filter((l) => l.drawn), springs, near };
  }, [all, linkedOnly]);

  const narrow = width < 640;
  const crowd = graph.nodes.length;
  const height = crowd <= 12 ? 320 : crowd > 450 ? (narrow ? 860 : 780) : crowd > 300 ? (narrow ? 760 : 680) : narrow ? 600 : 540;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // Measured now as well: the observer's first report waits for a rendered frame.
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (width === 0) return;
    const cx0 = width / 2;
    const cy0 = height / 2;
    // A resized box keeps the layout it had, moved to the new middle.
    const from = centre.current;
    centre.current = { x: cx0, y: cy0 };
    graph.nodes.forEach((n, i) => {
      if (n.x !== undefined && n.y !== undefined && from) {
        n.x += cx0 - from.x;
        n.y += cy0 - from.y;
      } else {
        const radius = 11 * Math.sqrt(i + 0.5);
        const angle = i * 2.399963;
        n.x = cx0 + radius * Math.cos(angle);
        n.y = cy0 + radius * Math.sin(angle);
      }
    });
    // More nodes in the same box: shorter links and a weaker push, so the graph still fits. Fewer: longer links, so it fills it.
    const tight = Math.max(0.5, Math.min(1.5, Math.sqrt(110 / crowd))) * (narrow ? 0.72 : 1);
    // A weaker pull along the longer side lets the graph spread to fill the box.
    const pull = narrow ? 0.15 : 0.09;
    const simulation = forceSimulation<Node, Link>(graph.nodes)
      .force(
        "link",
        forceLink<Node, Link>(graph.springs)
          .distance((l) => (l.drawn ? 40 : 30) * tight + l.target.r)
          // A project with several rules sits between them; one held only by a hub stays loosely near it.
          .strength((l) => (l.drawn ? 0.7 : 0.25)),
      )
      // The rules push each other apart, so each group of projects gets its own place.
      .force("charge", forceManyBody<Node>().strength((n) => (n.data.kind === "rule" ? -560 : -70) * tight * tight).distanceMax(280))
      .force("collide", forceCollide<Node>((n) => n.r + (n.data.kind === "rule" ? 12 : 4) * tight))
      .force("x", forceX<Node>(cx0).strength(pull * Math.min(1, (height / width) ** 2)))
      .force("y", forceY<Node>(cy0).strength(pull * Math.min(1, (width / height) ** 2)));
    sim.current = simulation;
    // A new layout or a new box starts from the whole picture.
    cancelAnimationFrame(glide.current);
    view.current = { k: 1, x: 0, y: 0 };
    setTier(0);
    setEdge("min");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      simulation.stop();
      simulation.tick(300);
    } else {
      simulation.on("tick", () => paint.current());
    }
    // Draw the layout as it stands: the first tick waits for an animation frame.
    paint.current();
    return () => {
      simulation.stop();
      sim.current = null;
    };
  }, [graph, width, height, narrow, crowd]);

  const clampX = (n: Node) => Math.max(n.r + PAD, Math.min(width - n.r - PAD, n.x ?? 0));
  const clampY = (n: Node) => Math.max(n.r + PAD, Math.min(height - n.r - PAD, n.y ?? 0));
  /** A name stays inside the box: its middle is kept half its (estimated) width from either edge. Enlarged, the box cuts it off as it does the nodes. */
  const labelX = (n: Node, at: number) => {
    if (view.current.k > 1) return at;
    const half = Math.min(short(n.data.name).length * 3.2 + 4, width / 2);
    return Math.max(half, Math.min(width - half, at));
  };

  /** Puts every drawn element where its node now is, through the view. Kept in a ref so the simulation always calls the latest one. */
  const paint = useRef(() => {});
  paint.current = () => {
    if (width === 0) return;
    const v = view.current;
    const sx = (n: Node) => clampX(n) * v.k + v.x;
    const sy = (n: Node) => clampY(n) * v.k + v.y;
    for (const n of graph.nodes) {
      const x = sx(n);
      const y = sy(n);
      els.current.nodes.get(n.id)?.setAttribute("transform", `translate(${x} ${y})`);
      const label = els.current.labels.get(n.id);
      if (label) {
        label.setAttribute("x", String(labelX(n, x)));
        label.setAttribute("y", String(n.data.kind === "project" ? y - n.r - 6 : y + n.r + 14));
      }
    }
    for (const l of graph.drawn) {
      const line = els.current.lines.get(`${l.source.id}|${l.target.id}`);
      if (!line) continue;
      line.setAttribute("x1", String(sx(l.source)));
      line.setAttribute("y1", String(sy(l.source)));
      line.setAttribute("x2", String(sx(l.target)));
      line.setAttribute("y2", String(sy(l.target)));
    }
  };

  /** Sets the view, kept within its limits: no closer than MAX_ZOOM, and never past an edge of the picture. */
  const place = useRef((_k: number, _x: number, _y: number) => {});
  place.current = (k, x, y) => {
    const next = zoomWithin(k);
    view.current = { k: next, x: Math.min(0, Math.max(width * (1 - next), x)), y: Math.min(0, Math.max(height * (1 - next), y)) };
    setTier(next >= 3 ? 2 : next >= 1.5 ? 1 : 0);
    setEdge(next === 1 ? "min" : next === MAX_ZOOM ? "max" : null);
    paint.current();
  };
  /** Zooms to `k`, keeping what is under the point (sx, sy) of the box where it is. */
  const zoomAt = useRef((_k: number, _sx: number, _sy: number) => {});
  zoomAt.current = (k, sx, sy) => {
    const v = view.current;
    const next = zoomWithin(k);
    place.current(next, sx - ((sx - v.x) / v.k) * next, sy - ((sy - v.y) / v.k) * next);
  };
  /** A zoom button: glides to `k` about the middle of the box. */
  const zoomTo = (k: number) => {
    cancelAnimationFrame(glide.current);
    const from = view.current.k;
    const to = zoomWithin(k);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      zoomAt.current(to, width / 2, height / 2);
      return;
    }
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / 180);
      zoomAt.current(from * (to / from) ** (1 - (1 - t) ** 3), width / 2, height / 2);
      if (t < 1) glide.current = requestAnimationFrame(frame);
    };
    glide.current = requestAnimationFrame(frame);
  };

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
      zoomAt.current(view.current.k * Math.exp(-delta * 0.01), ...at(e));
    };
    // Two fingers belong to the graph; one finger scrolls the page.
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && e.cancelable) e.preventDefault();
    };
    // Safari reports a trackpad pinch as gesture events.
    let gestureFrom = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gestureFrom = view.current.k;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      zoomAt.current(gestureFrom * g.scale, ...at(g));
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

  // After every render: elements that have just appeared (a name on hover, the other view) get their place.
  useLayoutEffect(() => paint.current());

  const point = (e: ReactPointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const onDown = (e: ReactPointerEvent<Element>, node: Node) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { node, ...point(e), moved: false, wasActive: active === node.id };
    setActive(node.id);
  };
  const onMove = (e: ReactPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || pinch.current) return;
    const p = point(e);
    if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < CLICK_SLOP) return;
    if (!d.moved) sim.current?.alphaTarget(0.25).restart();
    d.moved = true;
    // The pointer is in the box's coordinates; the node lives in the layout's.
    const v = view.current;
    d.node.fx = (p.x - v.x) / v.k;
    d.node.fy = (p.y - v.y) / v.k;
    // With motion reduced the simulation has no tick listener: move the node directly.
    d.node.x = d.node.fx;
    d.node.y = d.node.fy;
    paint.current();
  };
  const onUp = (e: ReactPointerEvent<Element>) => {
    const d = drag.current;
    if (!d) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    d.node.fx = null;
    d.node.fy = null;
    sim.current?.alphaTarget(0);
    // Keep `moved` until the click that follows has been swallowed.
    if (!d.moved) drag.current = null;
  };
  const onClick = (e: ReactMouseEvent<Element>, node: Node) => {
    const dragged = drag.current?.moved ?? false;
    // A finger cannot hover: its first tap names the node, the second opens it.
    const firstTap = (e.nativeEvent as PointerEvent).pointerType === "touch" && drag.current?.wasActive === false;
    drag.current = null;
    if (dragged || firstTap) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(hrefOf(node.data));
  };

  // On the drawing itself: two fingers pinch and move the view; a mouse drags the background of an enlarged picture.
  const onViewDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    cancelAnimationFrame(glide.current);
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, point(e));
      if (touches.current.size !== 2) return;
      // A node under the first finger is let go: the gesture is a pinch now.
      const d = drag.current;
      if (d) {
        d.node.fx = d.node.fy = null;
        d.moved = true;
        sim.current?.alphaTarget(0);
      }
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const v = view.current;
      pinch.current = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), k: v.k, lx: ((a.x + b.x) / 2 - v.x) / v.k, ly: ((a.y + b.y) / 2 - v.y) / v.k };
      return;
    }
    if (e.button !== 0 || view.current.k === 1 || (e.target as Element).closest("[data-node]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan.current = { ...point(e), vx: view.current.x, vy: view.current.y };
  };
  const onViewMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, point(e));
      const p = pinch.current;
      if (!p || touches.current.size < 2) return;
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const k = zoomWithin((p.k * Math.hypot(a.x - b.x, a.y - b.y)) / p.dist);
      // What was between the fingers stays between them.
      place.current(k, (a.x + b.x) / 2 - p.lx * k, (a.y + b.y) / 2 - p.ly * k);
      return;
    }
    const p = pan.current;
    if (!p) return;
    const at = point(e);
    place.current(view.current.k, p.vx + at.x - p.x, p.vy + at.y - p.y);
  };
  const onViewUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.delete(e.pointerId) && touches.current.size < 2) pinch.current = null;
    if (pan.current) {
      pan.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") zoomTo(view.current.k * ZOOM_STEP);
    else if (e.key === "-") zoomTo(view.current.k / ZOOM_STEP);
    else if (e.key === "0") zoomTo(1);
    else return;
    e.preventDefault();
  };

  const near = active ? graph.near.get(active) : null;
  const activeNode = active ? graph.nodes.find((n) => n.id === active) : null;
  const rules = graph.nodes.filter((n) => n.data.kind === "rule");
  const hasRule = (test: (d: ClusterRule) => boolean) => rules.some((n) => test(n.data as ClusterRule));
  // The rules seen most are named from the start (the data lists them first), and all of them once the picture is enlarged: their titles are long, and
  // ten of them side by side cover each other. A project is named when it is pointed at or lit as a neighbour of a rule with few projects, and when the
  // picture is enlarged further.
  const named = new Set(rules.slice(0, narrow ? 4 : 6).map((n) => n.id));
  const labelled = (n: Node) => {
    if (near) return n.id === active || (near.has(n.id) && (n.data.kind === "rule" || near.size <= 9));
    if (n.data.kind === "rule") return tier >= 1 || named.has(n.id);
    return tier >= 2;
  };

  return (
    <figure className={card("m-0 grid gap-3", { pad: "md" })}>
      <figcaption className="grid gap-1">
        <h2 id="clusters" className="m-0 scroll-mt-4 text-h3">
          {heading}
        </h2>
        <div className="grid max-w-prose-wide gap-1 text-small text-fg-muted">{children}</div>
      </figcaption>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="m-0 text-small text-fg-muted">
          {crowd - rules.length} төсөл, {rules.length} дохио, {graph.drawn.length} шугам
          {linkedOnly ? ` · шугамгүй ${looseCount} төслийг нуусан` : ""}
        </p>
        {canFilter ? (
          <div role="group" aria-label="Төслийн хүрээ" className={SEGMENTED_LIST}>
            <button type="button" aria-pressed={linkedOnly} onClick={() => setEverything(false)} className={SEGMENTED_ITEM}>
              Шугамтай
            </button>
            <button type="button" aria-pressed={!linkedOnly} onClick={() => setEverything(true)} className={SEGMENTED_ITEM}>
              Бүгд
            </button>
          </div>
        ) : null}
      </div>

      <div ref={wrap} tabIndex={-1} onKeyDown={onKey} className="relative overflow-hidden rounded-lg border border-line bg-surface-muted outline-none" style={{ height }}>
        {width > 0 ? (
          <svg
            ref={svg}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
            className={cx("block touch-pan-y select-none", edge !== "min" && "cursor-grab active:cursor-grabbing")}
            onPointerLeave={() => (drag.current ? undefined : setActive(null))}
            onPointerDown={onViewDown}
            onPointerMove={onViewMove}
            onPointerUp={onViewUp}
            onPointerCancel={onViewUp}
          >
            <g strokeLinecap="round">
              {graph.drawn.map((l) => {
                const lit = !near || active === l.source.id || active === l.target.id;
                return (
                  <line
                    key={`${l.source.id}|${l.target.id}`}
                    ref={(el) => void (el ? els.current.lines.set(`${l.source.id}|${l.target.id}`, el) : els.current.lines.delete(`${l.source.id}|${l.target.id}`))}
                    className={cx("stroke-line-strong transition-opacity duration-150", !lit && "opacity-15")}
                    strokeWidth={near && lit ? 1.5 : 1}
                  />
                );
              })}
            </g>
            {graph.nodes.map((n) => {
              const d = n.data;
              const lit = !near || near.has(n.id);
              return (
                <g
                  key={n.id}
                  data-node=""
                  ref={(el) => void (el ? els.current.nodes.set(n.id, el) : els.current.nodes.delete(n.id))}
                  className={cx("cursor-pointer transition-opacity duration-150", !lit && "opacity-15")}
                  onPointerEnter={() => (drag.current ? undefined : setActive(n.id))}
                  onPointerDown={(e) => onDown(e, n)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onClick={(e) => onClick(e, n)}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <a href={hrefOf(d)} tabIndex={-1} className="outline-none">
                    {/* A larger invisible target, so small nodes are easy to point at. */}
                    <circle r={Math.max(n.r + 4, 12)} fill="transparent" />
                    {d.kind === "project" ? (
                      <circle r={n.r} className="fill-brand stroke-surface-muted" strokeWidth={1.5} />
                    ) : (
                      <>
                        {d.hub ? <path d={diamond(n.r + 5)} className="fill-none stroke-fg" strokeWidth={1.25} strokeLinejoin="round" /> : null}
                        <path d={diamond(n.r)} className={RULE_CLASS[d.category]} strokeWidth={1.5} strokeLinejoin="round" strokeDasharray={dashOf(d.category)} />
                        <text textAnchor="middle" dominantBaseline="central" className={cx("pointer-events-none text-[10px] font-semibold tabular-nums", COUNT_CLASS[d.category])}>
                          {d.projectCount}
                        </text>
                      </>
                    )}
                  </a>
                </g>
              );
            })}
            {/* Names last, so no node covers one. */}
            {graph.nodes.filter(labelled).map((n) => (
              <text
                key={n.id}
                ref={(el) => void (el ? els.current.labels.set(n.id, el) : els.current.labels.delete(n.id))}
                textAnchor="middle"
                className={cx("pointer-events-none fill-fg stroke-surface-muted text-[11px]", (n.id === active || (!near && n.data.kind === "rule")) && "font-semibold")}
                strokeWidth={3}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {short(n.data.name)}
              </text>
            ))}
          </svg>
        ) : null}
        {width > 0 ? (
          <div role="group" aria-label="Томруулалт" className="absolute right-2 bottom-2 flex overflow-hidden rounded-md border border-line bg-surface shadow-card">
            <ZoomButton label="Жижигрүүлэх" disabled={edge === "min"} onClick={() => zoomTo(view.current.k / ZOOM_STEP)}>
              <path d="M4 9h10" />
            </ZoomButton>
            <ZoomButton label="Томруулах" disabled={edge === "max"} onClick={() => zoomTo(view.current.k * ZOOM_STEP)}>
              <path d="M4 9h10M9 4v10" />
            </ZoomButton>
            <ZoomButton label="Бүтнээр нь харах" disabled={edge === "min"} onClick={() => zoomTo(1)}>
              <path d="M3.5 7V3.5H7M11 3.5h3.5V7M14.5 11v3.5H11M7 14.5H3.5V11" />
            </ZoomButton>
          </div>
        ) : null}
      </div>

      <p aria-hidden="true" className="m-0 min-h-15 text-small sm:min-h-10">
        {activeNode ? (
          <>
            <span className="font-semibold text-fg">{activeNode.data.name}</span>
            <span className="text-fg-muted"> · {describe(activeNode.data)}</span>
          </>
        ) : (
          <span className="text-fg-muted">
            Дугуй эсвэл ромб дээр заахад холбоо нь тодорч, дэлгэрэнгүй нь энд гарна. Төсөл дээр дарахад хуудас нь, дохион дээр дарахад аргачлал нь нээгдэнэ. Товчоор, хоёр хуруугаар эсвэл Ctrl дараад
            гүйлгэж томруулна.
          </span>
        )}
      </p>

      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small text-fg-muted">
        <Key label="Төсөл">
          <circle cx={9} cy={7} r={4.5} className="fill-brand" />
        </Key>
        {SIGNAL_CATEGORIES.filter((c) => hasRule((d) => d.category === c)).map((c) => (
          <Key key={c} label={`«${STATES[c].label}» дохио (тоо нь илэрсэн төсөл)`}>
            <path d="M9 1.5L14.5 7L9 12.5L3.5 7Z" className={RULE_CLASS[c]} strokeWidth={1.5} strokeLinejoin="round" strokeDasharray={dashOf(c) ? "3 2" : undefined} />
          </Key>
        ))}
        {hasRule((d) => d.hub) ? (
          <Key label="Төслийн талаас илүүд илэрсэн дохио (шугамгүй)">
            <path d="M9 3.5L12.5 7L9 10.5L5.5 7Z" className="fill-surface stroke-fg-muted" strokeWidth={1.25} strokeLinejoin="round" />
            <path d="M9 0.5L15.5 7L9 13.5L2.5 7Z" className="fill-none stroke-fg" strokeWidth={1.25} strokeLinejoin="round" />
          </Key>
        ) : null}
        {graph.drawn.length > 0 ? (
          <Key label="Төсөлд илэрсэн дохио">
            <line x1={1} y1={7} x2={17} y2={7} className="stroke-line-strong" strokeWidth={1.5} strokeLinecap="round" />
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
      className="grid size-9 place-items-center border-0 border-l border-line bg-transparent text-fg first:border-l-0 hover:bg-surface-muted disabled:text-fg-muted disabled:opacity-50 disabled:hover:bg-transparent"
    >
      <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true" className="fill-none stroke-current" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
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
