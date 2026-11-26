"use client";

/**
 * Main navigation: inline links from 640px, one menu button below it. Escape
 * or a click outside closes the menu; Escape returns focus to the button.
 */
import { Menu } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { Button } from "./button";

/** `also`: other pages this item stands for, so it reads as current there too. */
type NavItem = { href: string; label: string; also?: string[] };

const LINK =
  "inline-flex min-h-11 items-center rounded-md px-3 text-[15px] leading-5 font-medium text-fg no-underline hover:bg-surface-muted " +
  "aria-[current]:font-bold aria-[current]:underline aria-[current]:decoration-brand aria-[current]:decoration-2 aria-[current]:underline-offset-[6px]";

function isCurrent(pathname: string, item: NavItem) {
  return [item.href, ...(item.also ?? [])].some((href) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`),
  );
}

export function SiteNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const links = (className: string) =>
    items.map((item) => (
      <li key={item.href}>
        <NextLink href={item.href} className={className} aria-current={isCurrent(pathname, item) ? (pathname === item.href ? "page" : "true") : undefined}>
          {item.label}
        </NextLink>
      </li>
    ));

  return (
    <>
      <nav aria-label="Үндсэн цэс" className="hidden sm:block">
        <ul className="m-0 flex list-none gap-2 p-0">{links(LINK)}</ul>
      </nav>
      <div className="sm:hidden">
        <Button
          ref={button}
          variant="plain"
          iconOnly
          aria-label="Цэс нээх"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <Menu aria-hidden="true" size={20} />
        </Button>
        <nav
          ref={menu}
          id="site-menu"
          aria-label="Үндсэн цэс"
          hidden={!open}
          className="absolute inset-x-0 top-full z-10 border-b border-line bg-surface shadow-md"
        >
          <ul className="m-0 grid list-none gap-1 px-4 py-2">{links(cx(LINK, "w-full"))}</ul>
        </nav>
      </div>
    </>
  );
}
