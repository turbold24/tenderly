"use client";

/**
 * The bidding network as a force-directed graph: a circle per supplier, a
 * square per project, a line where the supplier bid on the project or holds a
 * contract for it. Pointing at a node lights up its neighbours and names it in
 * the strip below; a click opens its page; a node can be dragged.
 *
 * The drawing is hidden from assistive technology: the supplier lists under it
 * carry the same companies as links, and the caption says what it shows.
 */
import { type Simulation, type SimulationLinkDatum, type SimulationNodeDatum, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import { useRouter } from "next/navigation";
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import type { BidNetwork as BidNetworkData, NetworkProject, NetworkSupplier } from "@/lib/data/bid-network";
import { formatMntCompact } from "@/lib/format";
import { card } from "./card";

type Node = SimulationNodeDatum & { id: string; r: number; data: NetworkSupplier | NetworkProject };
type Link = SimulationLinkDatum<Node> & { source: Node; target: Node; won: boolean };

const PAD = 14;
const PROJECT_R = 5;
/** A drag shorter than this many pixels is a click. */
const CLICK_SLOP = 4;
const LABEL_MAX = 24;

const supplierRadius = (s: NetworkSupplier) => (s.wonCount > 0 ? 6 + 12 * Math.sqrt(s.weight) : 5);
const hrefOf = (d: NetworkSupplier | NetworkProject) => (d.kind === "supplier" ? `/niiluulegch/${d.slug}` : `/tusul/${d.slug}`);
const short = (name: string) => (name.length > LABEL_MAX ? `${name.slice(0, LABEL_MAX - 1).trimEnd()}…` : name);

function describe(d: NetworkSupplier | NetworkProject): string {
  if (d.kind === "project") return `Төсөл · ${d.supplierCount} компани холбогдсон · ${d.winnerCount} нь шалгарсан буюу гэрээтэй`;
  const parts = [`Компани · ${d.projectCount} төсөл`, `Үнийн санал: ${d.bidCount}`, `Гэрээ: ${d.contractCount}`];
  if (d.contractCount > 0) parts.push(formatMntCompact(BigInt(d.amountMnt)));
  if (d.fired) parts.push("«Анхаарал шаардсан» дохиотой");
  return parts.join(" · ");
}

export function BidNetwork({ network }: { network: BidNetworkData }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sim = useRef<Simulation<Node, Link> | null>(null);
  const drag = useRef<{ node: Node; x: number; y: number; moved: boolean; wasActive: boolean } | null>(null);
  const centre = useRef<{ x: number; y: number } | null>(null);
  const [width, setWidth] = useState(0);
  const [, setFrame] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const narrow = width < 640;
  const height = narrow ? 600 : 540;

  // The graph the simulation moves: built once per network, laid out in a spiral so it opens from the middle.
  const graph = useMemo(() => {
    const nodes: Node[] = [
      ...network.suppliers.map((d) => ({ id: d.id, r: supplierRadius(d), data: d })),
      ...network.projects.map((d) => ({ id: d.id, r: PROJECT_R, data: d })),
    ];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: Link[] = network.links.flatMap((l) => {
      const source = byId.get(l.source);
      const target = byId.get(l.target);
      return source && target ? [{ source, target, won: l.won }] : [];
    });
    const near = new Map<string, Set<string>>(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) {
      near.get(l.source.id)!.add(l.target.id);
      near.get(l.target.id)!.add(l.source.id);
    }
    return { nodes, links, near };
  }, [network]);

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
        return;
      }
      const radius = 11 * Math.sqrt(i + 0.5);
      const angle = i * 2.399963;
      n.x = cx0 + radius * Math.cos(angle);
      n.y = cy0 + radius * Math.sin(angle);
    });
    // A weaker pull along the longer side lets the graph spread to fill the box.
    const pull = 0.09;
    const simulation = forceSimulation<Node, Link>(graph.nodes)
      .force("link", forceLink<Node, Link>(graph.links).distance(narrow ? 30 : 42).strength(0.8))
      .force("charge", forceManyBody<Node>().strength(narrow ? -55 : -110).distanceMax(240))
      .force("collide", forceCollide<Node>((n) => n.r + (narrow ? 3 : 5)))
      .force("x", forceX<Node>(cx0).strength(pull * Math.min(1, (height / width) ** 2)))
      .force("y", forceY<Node>(cy0).strength(pull * Math.min(1, (width / height) ** 2)));
    sim.current = simulation;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      simulation.stop();
      simulation.tick(300);
      setFrame((f) => f + 1);
    } else {
      simulation.on("tick", () => setFrame((f) => f + 1));
      // Draw the starting layout now: the first tick waits for an animation frame.
      setFrame((f) => f + 1);
    }
    return () => {
      simulation.stop();
      sim.current = null;
    };
  }, [graph, width, height, narrow]);

  const clampX = (n: Node) => Math.max(n.r + PAD, Math.min(width - n.r - PAD, n.x ?? 0));
  const clampY = (n: Node) => Math.max(n.r + PAD, Math.min(height - n.r - PAD, n.y ?? 0));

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
    if (!d) return;
    const p = point(e);
    if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < CLICK_SLOP) return;
    if (!d.moved) sim.current?.alphaTarget(0.25).restart();
    d.moved = true;
    d.node.fx = p.x;
    d.node.fy = p.y;
    // With motion reduced the simulation has no tick listener: move the node directly.
    d.node.x = p.x;
    d.node.y = p.y;
    setFrame((f) => f + 1);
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
  const onClick = (e: React.MouseEvent<Element>, node: Node) => {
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

  /** A name stays inside the box: its middle is kept half its (estimated) width from either edge. */
  const labelX = (n: Node) => {
    const half = Math.min(short(n.data.name).length * 3.2 + 4, width / 2);
    return Math.max(half, Math.min(width - half, clampX(n)));
  };

  const near = active ? graph.near.get(active) : null;
  const activeNode = active ? graph.nodes.find((n) => n.id === active) : null;
  const anyFired = network.suppliers.some((s) => s.fired);
  const labelled = (n: Node) =>
    near ? near.has(n.id) : n.data.kind === "supplier" && (n.data.projectCount > 1 || n.data.weight >= 0.25);

  return (
    <figure className={card("m-0 grid gap-3", { pad: "md" })}>
      <figcaption className="grid gap-1">
        <h2 id="network" className="m-0 text-h3">
          Оролцооны сүлжээ
        </h2>
        <p className="m-0 max-w-prose-wide text-small text-fg-muted">
          Дугуй нь компани, дөрвөлжин нь төсөл. Шугам нь компани тухайн төслийн тендерт үнийн санал өгсөн, эсвэл гэрээ байгуулсныг заана. Дугуйн
          хэмжээ нь бүртгэгдсэн гэрээний дүн. {network.suppliers.length} компани, {network.projects.length} төсөл, {network.links.length} холбоос. Холбоос
          нь зөрчил гэсэн үг биш.
        </p>
      </figcaption>

      <div ref={wrap} className="overflow-hidden rounded-lg border border-line bg-surface-muted" style={{ height }}>
        {width > 0 ? (
          <svg
            ref={svg}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
            className="block touch-pan-y select-none"
            onPointerLeave={() => (drag.current ? undefined : setActive(null))}
          >
            <g strokeLinecap="round">
              {graph.links.map((l) => {
                const lit = !near || active === l.source.id || active === l.target.id;
                return (
                  <line
                    key={`${l.source.id}|${l.target.id}`}
                    x1={clampX(l.source)}
                    y1={clampY(l.source)}
                    x2={clampX(l.target)}
                    y2={clampY(l.target)}
                    className={cx("transition-opacity duration-150", l.won ? "stroke-brand" : "stroke-line-strong", !lit && "opacity-15")}
                    strokeWidth={l.won ? 2 : 1}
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
                  transform={`translate(${clampX(n)} ${clampY(n)})`}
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
                      <rect x={-n.r} y={-n.r} width={n.r * 2} height={n.r * 2} rx={1.5} className="fill-line-strong stroke-surface-muted" strokeWidth={1.5} />
                    ) : (
                      <>
                        {d.fired ? <circle r={n.r + 3.5} className="fill-none stroke-fg" strokeWidth={1.5} /> : null}
                        <circle r={n.r} className={d.wonCount > 0 ? "fill-brand stroke-surface-muted" : "fill-surface stroke-brand"} strokeWidth={1.5} />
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
                x={labelX(n)}
                // A project is named under its square, clear of the company above it.
                y={n.data.kind === "project" ? clampY(n) + n.r + 15 : clampY(n) - n.r - 6}
                textAnchor="middle"
                className={cx("pointer-events-none fill-fg stroke-surface-muted text-[11px]", n.id === active && "font-semibold")}
                strokeWidth={3}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {short(n.data.name)}
              </text>
            ))}
          </svg>
        ) : null}
      </div>

      <p aria-hidden="true" className="m-0 min-h-10 text-small sm:min-h-5">
        {activeNode ? (
          <>
            <span className="font-semibold text-fg">{activeNode.data.name}</span>
            <span className="text-fg-muted"> · {describe(activeNode.data)}</span>
          </>
        ) : (
          <span className="text-fg-muted">Дугуй эсвэл дөрвөлжин дээр заахад дэлгэрэнгүй гарна. Дарвал хуудас нь нээгдэнэ, чирж хөдөлгөж болно.</span>
        )}
      </p>

      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small text-fg-muted">
        <Key label="Гэрээтэй буюу шалгарсан компани">
          <circle cx={9} cy={7} r={5} className="fill-brand" />
        </Key>
        <Key label="Зөвхөн үнийн санал өгсөн компани">
          <circle cx={9} cy={7} r={4.25} className="fill-surface stroke-brand" strokeWidth={1.5} />
        </Key>
        <Key label="Төсөл">
          <rect x={4.5} y={2.5} width={9} height={9} rx={1.5} className="fill-line-strong" />
        </Key>
        <Key label="Шалгарсан буюу гэрээ">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-brand" strokeWidth={2} strokeLinecap="round" />
        </Key>
        <Key label="Үнийн санал">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-line-strong" strokeWidth={1} strokeLinecap="round" />
        </Key>
        {anyFired ? (
          <Key label="«Анхаарал шаардсан» дохиотой">
            <circle cx={9} cy={7} r={3} className="fill-brand" />
            <circle cx={9} cy={7} r={5.75} className="fill-none stroke-fg" strokeWidth={1.25} />
          </Key>
        ) : null}
      </ul>
    </figure>
  );
}

function Key({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <svg width={18} height={14} viewBox="0 0 18 14" className="shrink-0">
        {children}
      </svg>
      {label}
    </li>
  );
}
