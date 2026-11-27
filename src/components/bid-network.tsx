"use client";

/**
 * The bidding network as a force-directed graph: a circle per company, a
 * square per project or tender, a line where the company bid on it or holds a
 * contract for it. Pointing at a node lights up its neighbours and names it in
 * the strip below; a click opens its page, when it has one; a node can be
 * dragged.
 *
 * With `focus`, the graph is one company's neighbourhood: that company is held
 * in the middle and drawn larger.
 *
 * The drawing is hidden from assistive technology: the lists on the page carry
 * the curated companies as links, and the caption says what the graph shows.
 */
import { type Simulation, type SimulationLinkDatum, type SimulationNodeDatum, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import { useRouter } from "next/navigation";
import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import type { BidNetwork as BidNetworkData, NetworkProject, NetworkSupplier } from "@/lib/data/bid-network";
import { formatMntCompact } from "@/lib/format";
import { card } from "./card";
import { SEGMENTED_ITEM, SEGMENTED_LIST } from "./segmented-control";

type Datum = NetworkSupplier | NetworkProject;
type Node = SimulationNodeDatum & { id: string; r: number; data: Datum };
type Link = SimulationLinkDatum<Node> & { source: Node; target: Node; won: boolean };

const PAD = 14;
const PROJECT_R = 5;
const FOCUS_R = 13;
/** A drag shorter than this many pixels is a click. */
const CLICK_SLOP = 4;
const LABEL_MAX = 24;
/** Above this many nodes the whole graph opens on its connected part only. */
const CROWDED = 150;

const supplierRadius = (s: NetworkSupplier) => (s.wonCount > 0 ? 6 + 12 * Math.sqrt(s.weight) : 5);
const hrefOf = (d: Datum) => (d.slug === null ? null : d.kind === "supplier" ? `/niiluulegch/${d.slug}` : `/tusul/${d.slug}`);
const short = (name: string) => (name.length > LABEL_MAX ? `${name.slice(0, LABEL_MAX - 1).trimEnd()}…` : name);
const marked = (d: Datum) => (d.kind === "supplier" ? d.blacklisted : d.complaintCount > 0);

function describe(d: Datum): string {
  if (d.kind !== "supplier") {
    const parts = [d.kind === "project" ? "Төсөл" : "Тендер (tender.gov.mn-ийн жагсаалтаас)", `Компани: ${d.supplierCount}`, `Шалгарсан буюу гэрээтэй: ${d.winnerCount}`];
    if (d.complaintCount > 0) parts.push(`Гомдол: ${d.complaintCount}`);
    return parts.join(" · ");
  }
  const parts = [d.slug === null ? "Компани (нэр нь бүртгэгдээгүй)" : "Компани", `Төсөл, тендер: ${d.projectCount}`, `Шалгарсан буюу гэрээтэй: ${d.wonCount}`];
  if (d.contractCount > 0) parts.push(formatMntCompact(BigInt(d.amountMnt)));
  if (d.fired) parts.push("«Анхаарал шаардсан» дохиотой");
  if (d.blacklisted) parts.push("Хар жагсаалтад бүртгэлтэй");
  return parts.join(" · ");
}

export function BidNetwork({ network, focus, heading, children }: { network: BidNetworkData; focus?: string; heading: string; children: ReactNode }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const sim = useRef<Simulation<Node, Link> | null>(null);
  const drag = useRef<{ node: Node; x: number; y: number; moved: boolean; wasActive: boolean } | null>(null);
  const centre = useRef<{ x: number; y: number } | null>(null);
  const [width, setWidth] = useState(0);
  const [, setFrame] = useState(0);
  const [active, setActive] = useState<string | null>(null);

  // Every node and link, built once per network. The simulation moves these objects.
  const all = useMemo(() => {
    const nodes: Node[] = [
      ...network.suppliers.map((d) => ({ id: d.id, r: d.id === focus ? Math.max(FOCUS_R, supplierRadius(d)) : supplierRadius(d), data: d })),
      ...network.projects.map((d) => ({ id: d.id, r: PROJECT_R, data: d })),
    ];
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: Link[] = network.links.flatMap((l) => {
      const source = byId.get(l.source);
      const target = byId.get(l.target);
      return source && target ? [{ source, target, won: l.won }] : [];
    });
    return { nodes, links };
  }, [network, focus]);

  // The curated nodes (those with a page) are always drawn; the rest only where repeat bidders meet.
  const core = (n: Node) => n.data.connected || n.data.slug !== null;
  const looseCount = all.nodes.filter((n) => !core(n)).length;
  const canFilter = !focus && looseCount > 0 && looseCount < all.nodes.length;
  const [everything, setEverything] = useState(all.nodes.length <= CROWDED);
  const connectedOnly = canFilter && !everything;

  // What is drawn: the whole network, or only its core.
  const graph = useMemo(() => {
    const nodes = connectedOnly ? all.nodes.filter(core) : all.nodes;
    const shown = new Set(nodes);
    const links = connectedOnly ? all.links.filter((l) => shown.has(l.source) && shown.has(l.target)) : all.links;
    const near = new Map<string, Set<string>>(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) {
      near.get(l.source.id)!.add(l.target.id);
      near.get(l.target.id)!.add(l.source.id);
    }
    // The companies without a name that turn up most: the only ones of their kind worth naming unasked.
    const frequent = new Set(
      nodes
        .filter((n) => n.data.kind === "supplier" && n.data.slug === null && n.data.projectCount >= 4)
        .sort((a, b) => (b.data as NetworkSupplier).projectCount - (a.data as NetworkSupplier).projectCount)
        .slice(0, 8)
        .map((n) => n.id),
    );
    return { nodes, links, near, frequent };
  }, [all, connectedOnly]);

  const narrow = width < 640;
  const crowd = graph.nodes.length;
  const height = focus ? (narrow ? 440 : 420) : crowd > 300 ? (narrow ? 760 : 680) : narrow ? 600 : 540;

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
      if (n.id === focus) {
        n.fx = n.x = cx0;
        n.fy = n.y = cy0;
      }
    });
    // More nodes in the same box: shorter links and a weaker push, so the graph still fits.
    const tight = Math.max(0.5, Math.min(1, Math.sqrt(110 / crowd))) * (narrow ? 0.72 : 1);
    // A weaker pull along the longer side lets the graph spread to fill the box.
    const pull = 0.09;
    const simulation = forceSimulation<Node, Link>(graph.nodes)
      .force("link", forceLink<Node, Link>(graph.links).distance(42 * tight).strength(0.8))
      .force("charge", forceManyBody<Node>().strength(-110 * tight * tight).distanceMax(240))
      .force("collide", forceCollide<Node>((n) => n.r + 5 * tight))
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
  }, [graph, width, height, narrow, crowd, focus]);

  const clampX = (n: Node) => Math.max(n.r + PAD, Math.min(width - n.r - PAD, n.x ?? 0));
  const clampY = (n: Node) => Math.max(n.r + PAD, Math.min(height - n.r - PAD, n.y ?? 0));
  /** A name stays inside the box: its middle is kept half its (estimated) width from either edge. */
  const labelX = (n: Node) => {
    const half = Math.min(short(n.data.name).length * 3.2 + 4, width / 2);
    return Math.max(half, Math.min(width - half, clampX(n)));
  };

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
    // The company in focus stays where it is put; any other node goes back to the simulation.
    if (d.node.id !== focus) {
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
    const href = hrefOf(node.data);
    if (dragged || firstTap || href === null || node.id === focus) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };

  const near = active ? graph.near.get(active) : null;
  const activeNode = active ? graph.nodes.find((n) => n.id === active) : null;
  const has = (test: (d: Datum) => boolean) => graph.nodes.some((n) => test(n.data));
  const labelled = (n: Node) => {
    if (near) return near.has(n.id);
    const d = n.data;
    if (n.id === focus) return true;
    if (d.kind !== "supplier") return false;
    if (focus && crowd <= 30) return true;
    return d.slug === null ? graph.frequent.has(n.id) : d.projectCount > 1 || d.weight >= 0.25;
  };
  const companies = graph.nodes.filter((n) => n.data.kind === "supplier").length;

  return (
    <figure className={card("m-0 grid gap-3", { pad: "md" })}>
      <figcaption className="grid gap-1">
        <h2 id="network" className="m-0 text-h3">
          {heading}
        </h2>
        <div className="grid max-w-prose-wide gap-1 text-small text-fg-muted">{children}</div>
      </figcaption>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="m-0 text-small text-fg-muted">
          {companies} компани, {crowd - companies} төсөл ба тендер, {graph.links.length} холбоос
          {connectedOnly ? ` · давтагдсан оролцогчид уулзаагүй ${looseCount} зангилааг нуусан` : ""}
        </p>
        {canFilter ? (
          <div role="group" aria-label="Сүлжээний хүрээ" className={SEGMENTED_LIST}>
            <button type="button" aria-pressed={connectedOnly} onClick={() => setEverything(false)} className={SEGMENTED_ITEM}>
              Давтагдсан
            </button>
            <button type="button" aria-pressed={!connectedOnly} onClick={() => setEverything(true)} className={SEGMENTED_ITEM}>
              Бүгд
            </button>
          </div>
        ) : null}
      </div>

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
              const href = n.id === focus ? null : hrefOf(d);
              const shape = (
                <>
                  {/* A larger invisible target, so small nodes are easy to point at. */}
                  <circle r={Math.max(n.r + 4, 12)} fill="transparent" />
                  {d.kind === "supplier" ? (
                    <>
                      {d.fired ? <circle r={n.r + 3.5} className="fill-none stroke-fg" strokeWidth={1.5} /> : null}
                      {n.id === focus ? <circle r={n.r + 5} className="fill-brand opacity-20" /> : null}
                      <circle r={n.r} className={d.wonCount > 0 ? "fill-brand stroke-surface-muted" : "fill-surface stroke-brand"} strokeWidth={1.5} />
                    </>
                  ) : (
                    <rect
                      x={-n.r}
                      y={-n.r}
                      width={n.r * 2}
                      height={n.r * 2}
                      rx={1.5}
                      className={d.kind === "project" ? "fill-line-strong stroke-surface-muted" : "fill-surface stroke-line-strong"}
                      strokeWidth={1.5}
                    />
                  )}
                  {marked(d) ? <circle cx={n.r * 0.8} cy={-n.r * 0.8} r={3} className="fill-fg stroke-surface-muted" strokeWidth={1} /> : null}
                </>
              );
              return (
                <g
                  key={n.id}
                  transform={`translate(${clampX(n)} ${clampY(n)})`}
                  className={cx("transition-opacity duration-150", href !== null ? "cursor-pointer" : "cursor-grab", !lit && "opacity-15")}
                  onPointerEnter={() => (drag.current ? undefined : setActive(n.id))}
                  onPointerDown={(e) => onDown(e, n)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onClick={(e) => onClick(e, n)}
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
            {/* Names last, so no node covers one. */}
            {graph.nodes.filter(labelled).map((n) => (
              <text
                key={n.id}
                x={labelX(n)}
                // A project is named under its square, clear of the company above it.
                y={n.data.kind === "supplier" ? clampY(n) - n.r - 6 : clampY(n) + n.r + 15}
                textAnchor="middle"
                className={cx("pointer-events-none fill-fg stroke-surface-muted text-[11px]", (n.id === active || n.id === focus) && "font-semibold")}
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
          <span className="text-fg-muted">Дугуй эсвэл дөрвөлжин дээр заахад дэлгэрэнгүй гарна. Хуудастай бол дарахад нээгдэнэ, чирж хөдөлгөж болно.</span>
        )}
      </p>

      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small text-fg-muted">
        <Key label="Гэрээтэй буюу шалгарсан компани">
          <circle cx={9} cy={7} r={5} className="fill-brand" />
        </Key>
        <Key label="Зөвхөн үнийн санал өгсөн компани">
          <circle cx={9} cy={7} r={4.25} className="fill-surface stroke-brand" strokeWidth={1.5} />
        </Key>
        {has((d) => d.kind === "project") ? (
          <Key label="Төсөл">
            <rect x={4.5} y={2.5} width={9} height={9} rx={1.5} className="fill-line-strong" />
          </Key>
        ) : null}
        {has((d) => d.kind === "tender") ? (
          <Key label="Тендер (хуудасгүй)">
            <rect x={5.25} y={3.25} width={7.5} height={7.5} rx={1.5} className="fill-surface stroke-line-strong" strokeWidth={1.5} />
          </Key>
        ) : null}
        <Key label="Шалгарсан буюу гэрээ">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-brand" strokeWidth={2} strokeLinecap="round" />
        </Key>
        <Key label="Үнийн санал">
          <line x1={1} y1={7} x2={17} y2={7} className="stroke-line-strong" strokeWidth={1} strokeLinecap="round" />
        </Key>
        {has((d) => d.kind === "supplier" && d.fired !== null) ? (
          <Key label="«Анхаарал шаардсан» дохиотой">
            <circle cx={9} cy={7} r={3} className="fill-brand" />
            <circle cx={9} cy={7} r={5.75} className="fill-none stroke-fg" strokeWidth={1.25} />
          </Key>
        ) : null}
        {has(marked) ? (
          <Key label="Гомдолтой тендер, хар жагсаалттай компани">
            <circle cx={9} cy={7} r={3} className="fill-fg" />
          </Key>
        ) : null}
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
