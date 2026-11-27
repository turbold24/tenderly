"use client";

/**
 * The small drawing in a step card's empty state. One per empty state, so the
 * three stay different facts in motion too:
 *
 * - NOT_SEARCHED: the money trail as four dotted outlines whose dots drift.
 *   The trail is there, nobody has walked it.
 * - SEARCHED_NOT_FOUND: a dashed document; a scan line crosses it and nothing
 *   fills in. The opposite of the startup animation, where the scan confirms.
 * - none ("Мэдээлэл алга"): three lines, the last one short, and a grey full
 *   stop that blinks twice and rests.
 *
 * Grey and the gap colour only: brand is for steps that have data. Decorative
 * (the icon, label and text beside it carry the state). It plays once, when
 * the drawing scrolls into view; styles are .td-empty in globals.css.
 */
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";

export type EmptyArtKind = "NOT_SEARCHED" | "SEARCHED_NOT_FOUND" | "none";

export function EmptyArt({ kind, className }: { kind: EmptyArtKind; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} aria-hidden="true" data-seen={seen ? "" : undefined} className={cx("td-empty", `td-empty--${ART[kind].name}`, className)}>
      {ART[kind].svg}
    </span>
  );
}

const ART = {
  NOT_SEARCHED: {
    name: "trail",
    svg: (
      <svg viewBox="0 0 132 12" width="132" height="12">
        <polygon style={{ "--i": 0 } as React.CSSProperties} points="1,1 32,1 24,11 1,11" />
        <polygon style={{ "--i": 1 } as React.CSSProperties} points="36,1 65,1 57,11 28,11" />
        <polygon style={{ "--i": 2 } as React.CSSProperties} points="69,1 98,1 90,11 61,11" />
        <polygon style={{ "--i": 3 } as React.CSSProperties} points="102,1 131,1 131,11 94,11" />
      </svg>
    ),
  },
  SEARCHED_NOT_FOUND: {
    name: "scan",
    svg: (
      <svg viewBox="0 0 76 50" width="76" height="50">
        <g className="td-empty__doc">
          <rect x="3" y="3" width="70" height="44" rx="3" />
          <line style={{ "--i": 0 } as React.CSSProperties} x1="12" y1="15" x2="52" y2="15" />
          <line style={{ "--i": 1 } as React.CSSProperties} x1="12" y1="25" x2="64" y2="25" />
          <line style={{ "--i": 2 } as React.CSSProperties} x1="12" y1="35" x2="42" y2="35" />
        </g>
        <rect className="td-empty__scanline" x="2.25" y="-2" width="1.5" height="54" />
      </svg>
    ),
  },
  none: {
    name: "stop",
    svg: (
      <svg viewBox="0 0 104 38" width="104" height="38">
        <rect className="td-empty__line" style={{ "--i": 0 } as React.CSSProperties} x="0" y="1" width="104" height="6" rx="1.5" />
        <rect className="td-empty__line" style={{ "--i": 1 } as React.CSSProperties} x="0" y="16" width="84" height="6" rx="1.5" />
        <rect className="td-empty__line" style={{ "--i": 2 } as React.CSSProperties} x="0" y="31" width="42" height="6" rx="1.5" />
        <rect className="td-empty__dot" x="46" y="31" width="6" height="6" />
      </svg>
    ),
  },
} as const;
