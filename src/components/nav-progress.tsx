"use client";

/**
 * The page-loading line on the header's bottom edge: an ink line with the
 * logo's full stop at its head. It starts when a navigation starts, slows as
 * it nears the end, and runs out and fades when the new page is in. A
 * navigation that finishes at once shows nothing. Styles: .td-nav in
 * globals.css. Decorative; Next's route announcer tells screen readers about
 * the new page.
 */
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Sent on window by instrumentation-client.ts when a navigation starts. */
const NAV_START_EVENT = "td:nav-start";

type Phase = "idle" | "loading" | "done";

/** The line stays hidden this long (the same delay is in globals.css), so quick navigations do not flash it. */
const SHOW_AFTER_MS = 120;
/** Run out to the edge (200ms), then fade (200ms). */
const FINISH_MS = 420;
/** If the arrival is never seen, put the line away. */
const GIVE_UP_MS = 20_000;

export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<Phase>("idle");
  const startedAt = useRef(0);

  useEffect(() => {
    const onStart = () => {
      startedAt.current = performance.now();
      setPhase("loading");
    };
    window.addEventListener(NAV_START_EVENT, onStart);
    return () => window.removeEventListener(NAV_START_EVENT, onStart);
  }, []);

  // The URL changed: the new page is in.
  useEffect(() => {
    setPhase((p) => {
      if (p !== "loading") return p;
      return performance.now() - startedAt.current < SHOW_AFTER_MS ? "idle" : "done";
    });
  }, [pathname, search]);

  useEffect(() => {
    if (phase === "idle") return;
    const timer = window.setTimeout(
      () => setPhase(phase === "loading" ? "done" : "idle"),
      phase === "loading" ? GIVE_UP_MS : FINISH_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <div className="td-nav" data-phase={phase} aria-hidden="true">
      <div className="td-nav__bar" />
    </div>
  );
}
