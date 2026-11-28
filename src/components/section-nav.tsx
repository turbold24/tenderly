"use client";

/**
 * The sections of a long page as a row of links that stays under the site
 * header while the page scrolls. The link of the section the reader is in is
 * underlined. The row is as wide as the window; its links keep the page's
 * column. A click scrolls the section to just below the row.
 */
import { type MouseEvent, useEffect, useRef, useState } from "react";

export type SectionLink = { id: string; label: string; count?: number };

/** The site header's height: the row sticks below it (`top-16`). */
const HEADER = 64;
/** The space left between the row and the section it scrolled to. */
const GAP = 24;

export function SectionNav({ label, sections }: { label: string; sections: SectionLink[] }) {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(sections[0]?.id);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // A section is the current one from the moment its heading passes under the row.
      const line = HEADER + (nav.current?.offsetHeight ?? 0) + GAP + 1;
      let found = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) found = s.id;
      }
      // At the end of the page the last section may be too short to reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) found = sections.at(-1)?.id;
      setCurrent(found);
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  const go = (e: MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const top = el.getBoundingClientRect().top + window.scrollY - HEADER - (nav.current?.offsetHeight ?? 0) - GAP;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: still ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <nav
      ref={nav}
      aria-label={label}
      className="sticky top-16 isolate z-(--z-raised) before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-b before:border-line before:bg-surface before:content-['']"
    >
      <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0">
        {sections.map((s) => (
          <li key={s.id} className="flex-none">
            <a
              href={`#${s.id}`}
              aria-current={s.id === current ? "location" : undefined}
              onClick={(e) => go(e, s.id)}
              className="inline-flex min-h-12 items-center gap-2 border-b-2 border-transparent px-3.5 text-control font-medium text-fg-muted no-underline hover:text-fg aria-[current]:border-brand aria-[current]:font-semibold aria-[current]:text-fg"
            >
              {s.label}
              {s.count === undefined ? null : (
                <span className="box-border inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full bg-surface-muted px-1.5 text-caption text-fg tabular-nums">
                  {s.count}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
