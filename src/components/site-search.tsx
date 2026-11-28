"use client";

/**
 * The header search: a button (or ⌘K / Ctrl+K) that opens a dialog with one
 * input and the matching projects, suppliers and tender codes, grouped. The
 * index (/khailt.json) is fetched the first time the dialog opens and matched
 * in the browser (lib/search.ts). Before a query is typed the dialog offers
 * two example queries and the two lists. In the input, arrow keys move
 * through the results and Enter opens one. A native modal <dialog>: Escape
 * closes it, focus stays inside and returns to the button.
 */
import { ArrowRight, ArrowUpRight, Building2, FileText, Gavel, Search, Users, X } from "lucide-react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { districtFromPath, scopePath } from "@/lib/districts";
import { SEARCH_KINDS, type SearchEntry, type SearchKind, searchEntries } from "@/lib/search";
import { Button } from "./button";

const KIND_LABEL: Record<SearchKind, string> = { project: "Төсөл", supplier: "Нийлүүлэгч", tender: "Тендерийн дугаар" };
const KIND_ICON = { project: FileText, supplier: Building2, tender: Gavel } as const;
/** Shorter queries match too much to be useful. */
const MIN_LENGTH = 2;
/** Results shown per group; the group's heading gives the full count. */
const PER_KIND = 5;
/** Kinds of work, never a supplier's name: the search must not point at one company. */
const SUGGESTIONS = ["Авто зам", "Тохижилт"];

const KBD = "rounded-sm border border-line bg-surface px-1.5 py-0.5 font-mono text-micro font-normal text-fg";
const SHORTCUT =
  "flex min-h-11 items-center gap-3 rounded-xl border border-line p-3 text-fg no-underline hover:border-brand-border hover:bg-brand-soft";

type Index = { state: "idle" | "loading" | "failed" } | { state: "ready"; entries: SearchEntry[] };

export function SiteSearch() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<Index>({ state: "idle" });
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!open) {
      if (el.open) el.close();
      return;
    }
    if (!el.open) el.showModal();
    input.current?.focus();
    if (index.state === "idle" || index.state === "failed") {
      setIndex({ state: "loading" });
      fetch("/khailt.json")
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((body: { entries: SearchEntry[] }) => setIndex({ state: "ready", entries: body.entries }))
        .catch(() => setIndex({ state: "failed" }));
    }
    // The index is fetched once per opening; its state must not re-run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const typed = query.trim().length >= MIN_LENGTH;
  const all = typed && index.state === "ready" ? searchEntries(index.entries, query, Infinity) : null;
  const flat = all ? SEARCH_KINDS.flatMap((kind) => all[kind].slice(0, PER_KIND)) : [];
  const total = all ? SEARCH_KINDS.reduce((sum, kind) => sum + all[kind].length, 0) : 0;
  const current = Math.min(active, Math.max(flat.length - 1, 0));
  const district = districtFromPath(pathname);

  const close = () => setOpen(false);

  // On the input only: Enter on a button must press it, not open a result.
  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (flat.length === 0) return;
      e.preventDefault();
      setActive((current + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter" && flat[current]) {
      e.preventDefault();
      router.push(flat[current].href);
      close();
    }
  };

  const status =
    index.state === "loading"
      ? "Хайлтын өгөгдлийг ачаалж байна."
      : index.state === "failed"
        ? "Хайлтын өгөгдөл ачаалагдсангүй. Хайлтыг хааж дахин нээнэ үү."
        : !typed
          ? "Хоёроос доошгүй тэмдэгт бичнэ үү."
          : `${total} тохирох мэдээлэл`;

  return (
    <>
      <button
        type="button"
        aria-label="Хайх"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        title="Хайх (⌘K / Ctrl+K)"
        onClick={() => setOpen(true)}
        // Drawn 36px square; the ::after widens what can be tapped to 44px.
        className="relative inline-flex size-9 flex-none cursor-pointer items-center justify-center rounded-lg border border-line bg-bg p-0 text-fg-muted after:absolute after:-inset-1 after:content-[''] hover:border-brand-border hover:bg-brand-soft hover:text-link"
      >
        <Search aria-hidden="true" size={16} />
      </button>
      <dialog
        ref={dialog}
        id="site-search"
        aria-labelledby="site-search-title"
        aria-describedby="site-search-hint"
        onClose={close}
        // Not left to the browser alone: in a search input Escape may only clear the field.
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          close();
        }}
        // A click on the backdrop lands on the dialog itself.
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="fixed inset-x-0 top-[8vh] m-0 mx-auto max-h-[84vh] w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-xl border border-line bg-surface p-0 text-fg shadow-md backdrop:bg-ink/40 sm:top-[12vh]"
      >
        <div className="flex max-h-[84vh] flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-line py-3 pr-2 pl-4 sm:pl-6">
            <div className="grid gap-1 py-1">
              <h2 id="site-search-title" className="m-0 text-body font-bold">
                Төсөл, нийлүүлэгч хайх
              </h2>
              <p id="site-search-hint" className="m-0 text-caption font-normal text-fg-muted">
                Бүх дүүрэг, аймгийн мэдээллээс нэр, төслийн дугаар, тендерийн дугаараар хайна.
              </p>
            </div>
            <Button variant="plain" iconOnly aria-label="Хайлтыг хаах" onClick={close}>
              <X aria-hidden="true" size={20} />
            </Button>
          </div>

          <form role="search" aria-label="Сайтаас хайх" className="relative border-b border-line" onSubmit={(e) => e.preventDefault()}>
            <Search aria-hidden="true" size={18} className="pointer-events-none absolute top-1/2 left-4 -mt-[9px] text-fg-muted sm:left-6" />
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
              placeholder="Жишээ нь: авто зам, BZD-2026-001"
              value={query}
              onKeyDown={onInputKeyDown}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              className="box-border min-h-12 w-full border-0 bg-transparent pr-4 pl-11 font-[inherit] text-body text-fg placeholder:text-fg-muted placeholder:opacity-100 sm:pl-13"
            />
          </form>

          <div className="min-h-48 overflow-y-auto p-2 sm:p-3">
            {!typed ? (
              <div className="grid gap-4 p-2">
                <div className="grid gap-2">
                  <p className="m-0 text-caption tracking-wider text-fg-muted uppercase">Хайлтын санал</p>
                  <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                    {SUGGESTIONS.map((s) => (
                      <li key={s}>
                        <button
                          type="button"
                          onClick={() => {
                            setQuery(s);
                            setActive(0);
                            input.current?.focus();
                          }}
                          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-4 font-[inherit] text-small font-medium text-fg hover:border-brand-border hover:bg-brand-soft"
                        >
                          <Search aria-hidden="true" size={14} /> {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
                  {[
                    { href: scopePath(district, "/tusul"), label: "Бүх төсөл", note: "Төслийн жагсаалт, шүүлтүүр", Icon: FileText },
                    { href: scopePath(district, "/niiluulegch"), label: "Бүх нийлүүлэгч", note: "Гэрээ, үнийн саналын мэдээлэл", Icon: Users },
                  ].map(({ href, label, note, Icon }) => (
                    <li key={href}>
                      <NextLink href={href} onClick={close} className={SHORTCUT}>
                        <span className="grid size-9 flex-none place-items-center rounded-lg bg-brand-soft text-link">
                          <Icon aria-hidden="true" size={18} />
                        </span>
                        <span className="grid grow gap-0.5">
                          <span className="text-small font-semibold">{label}</span>
                          <span className="text-caption font-normal text-fg-muted">{note}</span>
                        </span>
                        <ArrowRight aria-hidden="true" size={16} className="flex-none text-fg-muted" />
                      </NextLink>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {all && total === 0 ? (
              <div className="grid min-h-44 place-content-center justify-items-center gap-1 px-6 text-center">
                <p className="m-0 font-semibold">Тохирох мэдээлэл олдсонгүй</p>
                <p className="m-0 max-w-sm text-small text-fg-muted">
                  Бичиглэлээ шалгаад, төслийн дугаар эсвэл өөр түлхүүр үгээр дахин хайна уу.
                </p>
              </div>
            ) : null}

            {all && total > 0 ? (
              <div id="site-search-results" role="listbox" aria-label="Хайлтын үр дүн" className="grid gap-3">
                {SEARCH_KINDS.filter((kind) => all[kind].length > 0).map((kind) => {
                  const Icon = KIND_ICON[kind];
                  return (
                    <div key={kind} role="group" aria-labelledby={`site-search-${kind}`} className="grid gap-1">
                      <p id={`site-search-${kind}`} className="m-0 px-3 pt-1 text-caption tracking-wider text-fg-muted uppercase">
                        {KIND_LABEL[kind]} · {all[kind].length}
                      </p>
                      {all[kind].slice(0, PER_KIND).map((entry) => {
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
                            onClick={close}
                            className={cx(
                              "group flex items-center gap-3 rounded-xl px-3 py-2 text-fg no-underline hover:bg-surface-muted",
                              "aria-selected:bg-brand-soft",
                            )}
                          >
                            <span
                              className={cx(
                                "grid size-9 flex-none place-items-center rounded-lg",
                                kind === "project" ? "bg-brand-soft text-link" : "bg-surface-muted text-fg-muted",
                              )}
                            >
                              <Icon aria-hidden="true" size={18} />
                            </span>
                            <span className="grid min-w-0 grow gap-0.5">
                              <span className="line-clamp-2 text-small font-semibold break-words">{entry.label}</span>
                              <span className="line-clamp-1 text-caption font-normal text-fg-muted">{entry.detail}</span>
                            </span>
                            <ArrowUpRight aria-hidden="true" size={16} className="flex-none text-fg-muted group-aria-selected:text-link" />
                          </NextLink>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-muted px-4 py-2.5 text-caption font-normal text-fg-muted sm:px-6">
            <span role="status">{status}</span>
            <span aria-hidden="true" className="hidden items-center gap-3 sm:flex">
              <span>
                <kbd className={KBD}>↑↓</kbd> сонгох
              </span>
              <span>
                <kbd className={KBD}>Enter</kbd> нээх
              </span>
              <span>
                <kbd className={KBD}>Esc</kbd> хаах
              </span>
            </span>
          </div>
        </div>
      </dialog>
    </>
  );
}
