"use client";

/**
 * Zooming and moving a force-directed graph: the view, the gestures that
 * change it, and the buttons. Shared by the graphs that draw themselves in
 * the box's own pixels and place their elements by hand (bid-network.tsx,
 * evidence-network.tsx).
 *
 * The view says where a layout point p is drawn: p * k + (x, y). It is kept
 * in a ref and the graph is told to redraw (`onChange`), so a gesture costs no
 * React render. Only what a render needs is state: `tier`, how far in the
 * view is (0 to 3, for how many names to show), and `edge`, which button has
 * nothing left to do.
 *
 * Zoomed with the buttons, two fingers, the + and − keys, or the wheel while
 * Ctrl or ⌘ is held; the plain wheel and one finger scroll the page. Enlarged,
 * the picture is moved by dragging its background, never past its edges.
 */
import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";

export const MAX_ZOOM = 6;
/** One press of a zoom button. */
const ZOOM_STEP = 1.6;
const zoomWithin = (k: number) => Math.max(1, Math.min(MAX_ZOOM, k));

type Point = { x: number; y: number };

export function useGraphView({ wrap, svg, width, height, onChange, onPinch }: {
  /** The box: the wheel and two-finger listeners go on it. */
  wrap: RefObject<HTMLElement | null>;
  /** The drawing: pointer positions are measured against it. */
  svg: RefObject<SVGSVGElement | null>;
  width: number;
  height: number;
  /** Redraw: the view has changed. */
  onChange: () => void;
  /** A second finger has come down: let go of whatever the first one held. */
  onPinch?: () => void;
}) {
  const view = useRef({ k: 1, x: 0, y: 0 });
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ dist: number; k: number; lx: number; ly: number } | null>(null);
  const pan = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const glide = useRef(0);
  const [tier, setTier] = useState(0);
  const [edge, setEdge] = useState<"min" | "max" | null>("min");

  // Kept in refs so the listeners below always call the latest ones.
  const changed = useRef(onChange);
  changed.current = onChange;
  const pinched = useRef(onPinch);
  pinched.current = onPinch;

  /** Sets the view, kept within its limits: no closer than MAX_ZOOM, and never past an edge of the picture. */
  const place = useRef((_k: number, _x: number, _y: number) => {});
  place.current = (k, x, y) => {
    const next = zoomWithin(k);
    view.current = { k: next, x: Math.min(0, Math.max(width * (1 - next), x)), y: Math.min(0, Math.max(height * (1 - next), y)) };
    setTier(next >= 4.5 ? 3 : next >= 3 ? 2 : next >= 1.5 ? 1 : 0);
    setEdge(next === 1 ? "min" : next === MAX_ZOOM ? "max" : null);
    changed.current();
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
  /** Back to the whole picture, at once and without a redraw: for a new layout or a new box, which draws itself. */
  const reset = useCallback(() => {
    cancelAnimationFrame(glide.current);
    view.current = { k: 1, x: 0, y: 0 };
    setTier(0);
    setEdge("min");
  }, []);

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
  }, [wrap]);

  /** A pointer's place in the drawing, in the box's pixels. */
  const point = (e: ReactPointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  // On the drawing itself: two fingers pinch and move the view; a mouse drags the background of an enlarged picture.
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    cancelAnimationFrame(glide.current);
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, point(e));
      if (touches.current.size !== 2) return;
      pinched.current?.();
      const [a, b] = [...touches.current.values()] as [Point, Point];
      const v = view.current;
      pinch.current = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), k: v.k, lx: ((a.x + b.x) / 2 - v.x) / v.k, ly: ((a.y + b.y) / 2 - v.y) / v.k };
      return;
    }
    // A node (marked data-node) is the graph's own to drag.
    if (e.button !== 0 || view.current.k === 1 || (e.target as Element).closest("[data-node]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan.current = { ...point(e), vx: view.current.x, vy: view.current.y };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, point(e));
      const p = pinch.current;
      if (!p || touches.current.size < 2) return;
      const [a, b] = [...touches.current.values()] as [Point, Point];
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
  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.delete(e.pointerId) && touches.current.size < 2) pinch.current = null;
    if (pan.current) {
      pan.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") zoomTo(view.current.k * ZOOM_STEP);
    else if (e.key === "-") zoomTo(view.current.k / ZOOM_STEP);
    else if (e.key === "0") zoomTo(1);
    else return;
    e.preventDefault();
  };

  return {
    /** The current view. Read it when drawing; change it only through this hook. */
    view,
    /** Set while two fingers are down. */
    pinch,
    tier,
    edge,
    point,
    reset,
    zoomIn: () => zoomTo(view.current.k * ZOOM_STEP),
    zoomOut: () => zoomTo(view.current.k / ZOOM_STEP),
    zoomHome: () => zoomTo(1),
    /** For the <svg>. */
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
    /** For the box, which must be focusable (tabIndex -1). */
    onKeyDown,
  };
}

/** The three buttons, for the bottom-right corner of the box (which must be `relative`). */
export function ZoomButtons({ view }: { view: Pick<ReturnType<typeof useGraphView>, "edge" | "zoomIn" | "zoomOut" | "zoomHome"> }) {
  return (
    <div role="group" aria-label="Томруулалт" className="absolute right-2 bottom-2 flex overflow-hidden rounded-md border border-line bg-surface shadow-card">
      <ZoomButton label="Жижигрүүлэх" disabled={view.edge === "min"} onClick={view.zoomOut}>
        <path d="M4 9h10" />
      </ZoomButton>
      <ZoomButton label="Томруулах" disabled={view.edge === "max"} onClick={view.zoomIn}>
        <path d="M4 9h10M9 4v10" />
      </ZoomButton>
      <ZoomButton label="Бүтнээр нь харах" disabled={view.edge === "min"} onClick={view.zoomHome}>
        <path d="M3.5 7V3.5H7M11 3.5h3.5V7M14.5 11v3.5H11M7 14.5H3.5V11" />
      </ZoomButton>
    </div>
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
