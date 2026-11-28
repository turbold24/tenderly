"use client";

/**
 * The evidence network as a force-directed graph: a diamond per source
 * document, coloured by its kind, a circle per project, and a line where a
 * fact of the project cites the document. Pointing at a node lights up its
 * neighbours and names it in the strip below; a click opens the project's
 * page or the document itself; a node can be dragged.
 *
 * A document most projects cite (the budget annex) would bury the rest under
 * its lines. It is held at the top with its count, and its lines are drawn
 * only while it, or one of its projects, is pointed at.
 *
 * A project that cites one document only is ringed: that is what an audit
 * looks for. The picture can be enlarged and moved (graph-view.tsx).
 *
 * The drawing is hidden from assistive technology: the caption gives the
 * counts, and the list under the graph names the thinly sourced projects.
 */
import { type Simulation, type SimulationLinkDatum, type SimulationNodeDatum, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import { useRouter } from "next/navigation";
import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DocType } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import type { EvidenceDocument, EvidenceNetwork as EvidenceData, EvidenceProject } from "@/lib/data/evidence-network";
import { DOC_TYPE_LABELS } from "@/lib/labels";
import { card } from "./card";
import { ZoomButtons, useGraphView } from "./graph-view";

type Datum = EvidenceDocument | EvidenceProject;
type Node = SimulationNodeDatum & { id: string; r: number; data: Datum };
type Link = SimulationLinkDatum<Node> & { source: Node; target: Node; facts: number; wide: boolean };

const PAD = 14;
const PROJECT_R = 4.5;
const WIDE_R = 11;
/** A drag shorter than this many pixels is a click. */
const CLICK_SLOP = 4;
const LABEL_MAX = 30;

/** One fill per kind of document. The legend and the strip name the kind in words. */
const DOC_FILL: Record<DocType, string> = {
  BUDGET_RESOLUTION: "fill-honey-500",
  TENDER_NOTICE: "fill-indigo-400",
  TENDER_RESULT: "fill-teal-700",
  CONTRACT: "fill-plum-600",
  PROGRESS_REPORT: "fill-brick-500",
  OTHER: "fill-line-strong",
};
const DOC_TYPES = Object.keys(DOC_FILL) as DocType[];

const documentRadius = (d: EvidenceDocument) => (d.wide ? WIDE_R : Math.min(9, 4.5 + 1.6 * Math.sqrt(Math.max(0, d.projectCount - 1))));
const short = (name: string) => (name.length > LABEL_MAX ? `${name.slice(0, LABEL_MAX - 1).trimEnd()}…` : name);
/** A project that leans on one document, or none. */
const thin = (d: Datum) => d.kind === "project" && d.documentCount <= 1;

function describe(d: Datum): string {
  if (d.kind === "project") {
    const parts = ["Төсөл", `Эх баримт: ${d.documentCount}`, `Баримт иш татсан мөр: ${d.factCount}`];
    if (d.documentCount === 1) parts.push("Ганц эх баримтад тулгуурласан");
    if (d.documentCount === 0) parts.push("Эх баримтгүй");
    return parts.join(" · ");
  }
  const parts = [DOC_TYPE_LABELS[d.docType], d.publisher, `Төсөл: ${d.projectCount}`, `Иш татсан мөр: ${d.factCount}`];
  if (d.unused) parts.push("Одоогоор юу ч иш татаагүй");
  return parts.join(" · ");
}

export function EvidenceNetwork({ network, heading, children }: { network: EvidenceData; heading: string; children: ReactNode }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sim = useRef<Simulation<Node, Link> | null>(null);
  const drag = useRef<{ node: Node; x: number; y: number; moved: boolean; wasActive: boolean } | null>(null);
  const centre = useRef<{ x: number; y: number } | null>(null);
  // The drawn elements by id. The simulation moves them directly (see `paint`).
  const els = useRef({ nodes: new Map<string, SVGGElement>(), lines: new Map<string, SVGLineElement>(), labels: new Map<string, SVGTextElement>() });
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<string | null>(null);

  // Every node and link, built once per network. The simulation moves these objects.
  const graph = useMemo(() => {
    const nodes: Node[] = [
      ...network.documents.map((d) => ({ id: d.id, r: documentRadius(d), data: d })),
      ...network.projects.map((d) => ({ id: d.id, r: PROJECT_R, data: d })),
    ];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: Link[] = network.links.flatMap((l) => {
      const source = byId.get(l.source);
      const target = byId.get(l.target);
      return source && target ? [{ source, target, facts: l.facts, wide: l.wide }] : [];
    });
    const near = new Map<string, Set<string>>(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) {
      near.get(l.source.id)!.add(l.target.id);
      near.get(l.target.id)!.add(l.source.id);
    }
    return { nodes, links, near, wide: nodes.filter((n) => n.data.kind === "document" && n.data.wide) };
  }, [network]);

  const narrow = width < 640;
  const crowd = graph.nodes.length;
  const height = crowd <= 30 ? 380 : narrow ? 580 : 620;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // Measured now as well: the observer's first report waits for a rendered frame.
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const zoom = useGraphView({
    wrap,
    svg,
    width,
    height,
    onChange: () => paint.current(),
    // A node under the first finger is let go: the gesture is a pinch now.
    onPinch: () => {
      const d = drag.current;
      if (!d) return;
      if (!graph.wide.includes(d.node)) d.node.fx = d.node.fy = null;
      d.moved = true;
      sim.current?.alphaTarget(0);
    },
  });
  const { view, tier } = zoom;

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
    // The wide documents are held in a row along the top, out of the layout.
    const gap = Math.min(220, (width - 2 * PAD) / Math.max(1, graph.wide.length));
    graph.wide.forEach((n, i) => {
      n.fx = n.x = cx0 + (i - (graph.wide.length - 1) / 2) * gap;
      n.fy = n.y = PAD + WIDE_R + 6;
    });
    const tight = Math.max(0.5, Math.min(1.5, Math.sqrt(110 / crowd))) * (narrow ? 0.72 : 1);
    const pull = narrow ? 0.15 : 0.09;
    const simulation = forceSimulation<Node, Link>(graph.nodes)
      // A wide document's links would drag every project to the top: they take no part.
      .force("link", forceLink<Node, Link>(graph.links.filter((l) => !l.wide)).distance(30 * tight).strength(0.9))
      .force("charge", forceManyBody<Node>().strength((n) => (graph.wide.includes(n) ? 0 : -70 * tight * tight)).distanceMax(200))
      .force("collide", forceCollide<Node>((n) => n.r + 4 * tight))
      .force("x", forceX<Node>(cx0).strength(pull * Math.min(1, (height / width) ** 2)))
      // A little below the middle: the top row belongs to the wide documents.
      .force("y", forceY<Node>(cy0 + (graph.wide.length > 0 ? 18 : 0)).strength(pull * Math.min(1, (width / height) ** 2)));
    sim.current = simulation;
    // A new layout or a new box starts from the whole picture.
    zoom.reset();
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
  }, [graph, width, height, narrow, crowd, zoom.reset]);

  const clampX = (n: Node) => Math.max(n.r + PAD, Math.min(width - n.r - PAD, n.x ?? 0));
  const clampY = (n: Node) => Math.max(n.r + PAD, Math.min(height - n.r - PAD, n.y ?? 0));
  /** A name stays inside the box: its middle is kept half its (estimated) width from either edge. Enlarged, the box cuts it off as it does the nodes. */
  const labelX = (n: Node, at: number) => {
    if (view.current.k > 1) return at;
    const half = Math.min(short(n.data.kind === "document" ? n.data.title : n.data.name).length * 3.2 + 4, width / 2);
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
        label.setAttribute("y", String(y + n.r + 15));
      }
    }
    for (const l of graph.links) {
      const line = els.current.lines.get(`${l.source.id}|${l.target.id}`);
      if (!line) continue;
      line.setAttribute("x1", String(sx(l.source)));
      line.setAttribute("y1", String(sy(l.source)));
      line.setAttribute("x2", String(sx(l.target)));
      line.setAttribute("y2", String(sy(l.target)));
    }
  };
  // After every render: elements that have just appeared (a name or a wide document's lines on hover) get their place.
  useLayoutEffect(() => paint.current());

  const onDown = (e: ReactPointerEvent<Element>, node: Node) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { node, ...zoom.point(e), moved: false, wasActive: active === node.id };
    setActive(node.id);
  };
  const onMove = (e: ReactPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || zoom.pinch.current) return;
    const p = zoom.point(e);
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
    // A wide document stays where it is put; any other node goes back to the simulation.
    if (!graph.wide.includes(d.node)) {
      d.node.fx = null;
      d.node.fy = null;
    }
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
    // A document opens in a new tab, by its own link. A project is a page of this site.
    if (node.data.kind === "document" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(`/tusul/${node.data.slug}`);
  };

  const near = active ? graph.near.get(active) : null;
  const activeNode = active ? graph.nodes.find((n) => n.id === active) : null;
  const labelled = (n: Node) => {
    if (near) return near.has(n.id);
    const d = n.data;
    if (d.kind === "document") return d.wide || tier >= 2 || (tier === 1 && d.projectCount > 1);
    return tier >= 3;
  };
  const kinds = DOC_TYPES.filter((t) => network.documents.some((d) => d.docType === t));
  const count = (test: (d: Datum) => boolean) => graph.nodes.filter((n) => test(n.data)).length;

  return (
    <figure className={card("m-0 grid gap-3", { pad: "md" })}>
      <figcaption className="grid gap-1">
        <h2 id="evidence" className="m-0 scroll-mt-4 text-h3">
          {heading}
        </h2>
        <div className="grid max-w-prose-wide gap-1 text-small text-fg-muted">{children}</div>
      </figcaption>

      <p className="m-0 text-small text-fg-muted">
        {network.documents.length} эх баримт, {network.projects.length} төсөл, {network.links.length} холбоос
      </p>

      <div ref={wrap} tabIndex={-1} onKeyDown={zoom.onKeyDown} className="relative overflow-hidden rounded-lg border border-line bg-surface-muted outline-none" style={{ height }}>
        {width > 0 ? (
          <svg
            ref={svg}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
            className={cx("block touch-pan-y select-none", zoom.edge !== "min" && "cursor-grab active:cursor-grabbing")}
            onPointerLeave={() => (drag.current ? undefined : setActive(null))}
            {...zoom.handlers}
          >
            <g strokeLinecap="round">
              {graph.links.map((l) => {
                const mine = active === l.source.id || active === l.target.id;
                // A wide document's lines only while one of their ends is pointed at.
                if (l.wide && !mine) return null;
                return (
                  <line
                    key={`${l.source.id}|${l.target.id}`}
                    ref={(el) => void (el ? els.current.lines.set(`${l.source.id}|${l.target.id}`, el) : els.current.lines.delete(`${l.source.id}|${l.target.id}`))}
                    className={cx("transition-opacity duration-150", l.wide ? "stroke-honey-500" : "stroke-line-strong", near && !mine && "opacity-15")}
                    strokeWidth={Math.min(3, 1 + 0.5 * (l.facts - 1))}
                  />
                );
              })}
            </g>
            {graph.nodes.map((n) => {
              const d = n.data;
              const lit = !near || near.has(n.id);
              const href = d.kind === "document" ? d.url : `/tusul/${d.slug}`;
              // A diamond is a square on its corner: its half-diagonal is the node's radius.
              const side = n.r * Math.SQRT2;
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
                  <a href={href} tabIndex={-1} className="outline-none" {...(d.kind === "document" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                    {/* A larger invisible target, so small nodes are easy to point at. */}
                    <circle r={Math.max(n.r + 4, 12)} fill="transparent" />
                    {d.kind === "document" ? (
                      <rect
                        x={-side / 2}
                        y={-side / 2}
                        width={side}
                        height={side}
                        rx={1.5}
                        transform="rotate(45)"
                        className={d.unused ? "fill-surface stroke-line-strong" : cx(DOC_FILL[d.docType], "stroke-surface-muted")}
                        strokeWidth={1.5}
                        strokeDasharray={d.unused ? "3 2" : undefined}
                      />
                    ) : (
                      <circle r={n.r} className={thin(d) ? "fill-surface stroke-fg" : "fill-surface stroke-line-strong"} strokeWidth={thin(d) ? 2.25 : 1.5} />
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
                className={cx("pointer-events-none fill-fg stroke-surface-muted text-[11px]", (n.id === active || (n.data.kind === "document" && n.data.wide)) && "font-semibold")}
                strokeWidth={3}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {n.data.kind === "document" ? `${short(n.data.title)}${n.data.wide ? ` · ${n.data.projectCount} төсөл` : ""}` : short(n.data.name)}
              </text>
            ))}
          </svg>
        ) : null}
        {width > 0 ? <ZoomButtons view={zoom} /> : null}
      </div>

      <p aria-hidden="true" className="m-0 min-h-10 text-small sm:min-h-5">
        {activeNode ? (
          <>
            <span className="font-semibold text-fg">{activeNode.data.kind === "document" ? activeNode.data.title : activeNode.data.name}</span>
            <span className="text-fg-muted"> · {describe(activeNode.data)}</span>
          </>
        ) : (
          <span className="text-fg-muted">
            Ромбо эсвэл дугуй дээр заахад дэлгэрэнгүй гарна. Дарахад төслийн хуудас эсвэл эх баримт нээгдэнэ, чирж хөдөлгөж болно. Товчоор, хоёр хуруугаар эсвэл Ctrl дараад
            гүйлгэж томруулна.
          </span>
        )}
      </p>

      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small text-fg-muted">
        {kinds.map((t) => (
          <Key key={t} label={DOC_TYPE_LABELS[t]}>
            <rect x={5} y={3} width={8} height={8} rx={1.25} transform="rotate(45 9 7)" className={DOC_FILL[t]} />
          </Key>
        ))}
        {count((d) => d.kind === "document" && d.unused) > 0 ? (
          <Key label="Юу ч иш татаагүй баримт">
            <rect x={5} y={3} width={8} height={8} rx={1.25} transform="rotate(45 9 7)" className="fill-surface stroke-line-strong" strokeWidth={1.25} strokeDasharray="3 2" />
          </Key>
        ) : null}
        <Key label="Төсөл">
          <circle cx={9} cy={7} r={4.25} className="fill-surface stroke-line-strong" strokeWidth={1.5} />
        </Key>
        {count(thin) > 0 ? (
          <Key label="Ганц эх баримттай төсөл">
            <circle cx={9} cy={7} r={4} className="fill-surface stroke-fg" strokeWidth={2.25} />
          </Key>
        ) : null}
        <Key label="Төслийн мөр баримтыг иш татсан">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-line-strong" strokeWidth={1.5} strokeLinecap="round" />
        </Key>
      </ul>
    </figure>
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
