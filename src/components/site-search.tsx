"use client";

/**
 * The header search: a button that opens a panel under the header with one
 * input and the matching projects, suppliers and tender codes, grouped. The
 * index (/khailt.json) is fetched the first time the panel opens and matched
 * in the browser (lib/search.ts). In the input, arrow keys move through the
 * results and Enter opens one; Escape closes the panel from anywhere in it and
 * returns focus to the button.
 */
import { Search, X } from "lucide-react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { SEARCH_KINDS, type SearchEntry, type SearchKind, searchEntries } from "@/lib/search";
import { Button } from "./button";

const KIND_LABEL: Record<SearchKind, string> = { project: "Төсөл", supplier: "Нийлүүлэгч", tender: "Тендерийн дугаар" };
/** Shorter queries match too much to be useful. */
const MIN_LENGTH = 2;

type Index = { state: "idle" | "loading" | "failed" } | { state: "ready"; entries: SearchEntry[] };

export function SiteSearch() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<Index>({ state: "idle" });
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    if (index.state === "idle" || index.state === "failed") {
      setIndex({ state: "loading" });
      fetch("/khailt.json")
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((body: { entries: SearchEntry[] }) => setIndex({ state: "ready", entries: body.entries }))
        .catch(() => setIndex({ state: "failed" }));
    }
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
    // The index is fetched once per opening; its state must not re-run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ready = query.trim().length >= MIN_LENGTH && index.state === "ready";
  const groups = ready ? searchEntries(index.entries, query) : null;
  const flat = groups ? SEARCH_KINDS.flatMap((kind) => groups[kind]) : [];
  const current = Math.min(active, Math.max(flat.length - 1, 0));

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const onPanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    close();
  };

  // On the input only: Enter on the close button must close, not open a result.
  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (flat.length === 0) return;
      e.preventDefault();
      setActive((current + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter" && flat[current]) {
      e.preventDefault();
      router.push(flat[current].href);
      setOpen(false);
    }
  };

  return (
    <>
      <Button
        ref={button}
        variant="plain"
        iconOnly
        aria-label="Хайх"
        aria-expanded={open}
        aria-controls="site-search"
        onClick={() => setOpen((v) => !v)}
      >
        <Search aria-hidden="true" size={20} />
      </Button>
      <div
        ref={panel}
        id="site-search"
        hidden={!open}
        className="absolute inset-x-0 top-full z-10 border-b border-line bg-surface shadow-md"
        onKeyDown={onPanelKeyDown}
      >
        <div className="mx-auto grid max-w-3xl gap-3 px-4 py-4 sm:px-6">
          <form role="search" aria-label="Сайтаас хайх" className="flex items-center gap-2" onSubmit={(e) => e.preventDefault()}>
            <div className="relative grow">
              <Search aria-hidden="true" size={18} className="pointer-events-none absolute top-1/2 left-3 -mt-[9px] text-fg-muted" />
              <input
                ref={input}
                type="search"
                role="combobox"
                aria-label="Төсөл, нийлүүлэгч, тендерийн дугаараар хайх"
                aria-expanded={flat.length > 0}
                aria-controls="site-search-results"
                aria-activedescendant={flat[current] ? `site-search-${current}` : undefined}
                aria-autocomplete="list"
                autoComplete="off"
                placeholder="Төсөл, нийлүүлэгч, тендерийн дугаар"
                value={query}
                onKeyDown={onInputKeyDown}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                className="box-border min-h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-10 font-[inherit] text-[16px] leading-6 text-fg placeholder:text-fg-muted placeholder:opacity-100"
              />
            </div>
            <Button variant="plain" iconOnly aria-label="Хайлтыг хаах" onClick={close}>
              <X aria-hidden="true" size={20} />
            </Button>
          </form>

          <div role="status" className="text-small text-fg-muted empty:hidden">
            {index.state === "loading"
              ? "Хайлтын өгөгдлийг ачаалж байна."
              : index.state === "failed"
                ? "Хайлтын өгөгдөл ачаалагдсангүй. Хайлтыг хааж дахин нээнэ үү."
                : query.trim().length < MIN_LENGTH
                  ? "Хоёроос доошгүй тэмдэгт бичнэ үү."
                  : flat.length === 0
                    ? "Тохирох үр дүн алга."
                    : null}
          </div>

          {groups && flat.length > 0 ? (
            <div id="site-search-results" role="listbox" aria-label="Хайлтын үр дүн" className="grid max-h-[60vh] gap-3 overflow-y-auto">
              {SEARCH_KINDS.filter((kind) => groups[kind].length > 0).map((kind) => (
                <div key={kind} role="group" aria-labelledby={`site-search-${kind}`} className="grid gap-1">
                  <p id={`site-search-${kind}`} className="m-0 text-caption tracking-wider text-fg-muted uppercase">
                    {KIND_LABEL[kind]}
                  </p>
                  {groups[kind].map((entry) => {
                    const i = flat.indexOf(entry);
                    return (
                      <NextLink
                        key={entry.href + entry.label}
                        id={`site-search-${i}`}
                        role="option"
                        aria-selected={i === current}
                        href={entry.href}
                        tabIndex={-1}
                        onMouseEnter={() => setActive(i)}
                        // A result on the current page (a #hash) does not change the pathname.
                        onClick={() => setOpen(false)}
                        className={cx(
                          "grid gap-0.5 rounded-md px-3 py-2 text-fg no-underline hover:bg-surface-muted",
                          "aria-selected:bg-brand-soft",
                        )}
                      >
                        <span className="line-clamp-2 text-small font-semibold break-words">{entry.label}</span>
                        <span className="line-clamp-1 text-caption font-normal text-fg-muted">{entry.detail}</span>
                      </NextLink>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
