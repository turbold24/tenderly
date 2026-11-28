"use client";

/**
 * The suppliers page below the site header: a head as wide as the window (the
 * totals on the left, the signal count on the right), then the list. The list
 * is one table with three filters (with a contract, bid only, with a fired
 * signal), a search over name and register number, and a second view of the
 * same companies as the bidding network.
 *
 * A row with a fired signal is tinted, carries the «Анхаарах» mark and leads
 * its list. The list opens on its first rows; one button shows the rest.
 */
import { ArrowRight, ChevronDown, ChevronRight, Filter, List, Search, Waypoints } from "lucide-react";
import NextLink from "next/link";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import type { SignalStatus } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { formatMnt, formatMntCompact, formatPercent } from "@/lib/format";
import { DISCLAIMER, NO_REGISTER_SHORT, REGISTER_BY_NAME_SHORT } from "@/lib/labels";
import { STATES } from "@/lib/states";
import { HOME_BLEED } from "./home-hero";
import { SEGMENTED_ITEM, SEGMENTED_LIST } from "./segmented-control";

export type SupplierItem = {
  key: string;
  slug: string;
  name: string;
  register: string | null;
  /** True when the register was matched from the state registry by the name. */
  registerByName: boolean;
  /** Place in its own list, from 1: by contract total, or by name for a supplier that only bid. */
  rank: number;
  contractCount: number;
  projectCount: number;
  bidCount: number;
  /** Digit string; "0" for a supplier that only bid. */
  amountMnt: string;
  /** Percent of the scope's recorded contract total, and of the largest supplier's total. */
  share: number;
  barShare: number;
  /** The status of its one signal (repeat-winner), computed country-wide. */
  signal: SignalStatus;
};

type Filter = "contracted" | "bidders" | "fired";
type View = "list" | "network";

/** Rows shown before «show the rest». */
const FIRST_ROWS = 20;

const GRID_RANKED = "lg:grid-cols-[56px_minmax(0,2.2fr)_110px_110px_150px_minmax(200px,1.3fr)_72px]";
const GRID_BIDDERS = "md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.6fr)_130px_170px_32px]";
const TABLE = "box-border overflow-hidden rounded-xl border border-line bg-surface shadow-card";
const TABLE_HEAD = "hidden items-center gap-x-5 border-b border-line bg-slate-50 px-7 py-3 text-caption tracking-[0.04em] text-fg-muted uppercase";
const ROW_LINK = "rounded-[2px] text-fg no-underline after:absolute after:inset-0 after:content-[''] hover:underline hover:underline-offset-[3px]";
const BUTTON =
  "box-border inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 font-[inherit] text-small font-semibold text-fg hover:bg-surface-muted";
/** A column's name, for where the header row is not shown: before its value on a narrow screen, read out on a wide one. */
const CELL_LABEL = "font-normal text-fg-muted lg:sr-only";

const registerText = (s: SupplierItem) => (s.register ? `РД ${s.register}${s.registerByName ? ` · ${REGISTER_BY_NAME_SHORT}` : ""}` : NO_REGISTER_SHORT);

export function SupplierBrowser({ head, contracted, biddersOnly, rule, network, networkCounts }: {
  /** The left of the head: where this is, the h1, the totals. */
  head: ReactNode;
  /** Largest contract total first. */
  contracted: SupplierItem[];
  /** By name. */
  biddersOnly: SupplierItem[];
  /** The signal every supplier is checked for: its name and its thresholds. */
  rule: { title: string; detail: string };
  /** The bidding network, drawn only when its view is chosen. Null when there is nothing to draw. */
  network: ReactNode;
  networkCounts: { companies: number; projects: number; links: number } | null;
}) {
  const [filter, setFilter] = useState<Filter>("contracted");
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // A fired signal leads its list; the rest keep their order.
  const firedFirst = (list: SupplierItem[]) => [...list.filter((s) => s.signal === "FIRED"), ...list.filter((s) => s.signal !== "FIRED")];
  const lists: Record<Filter, SupplierItem[]> = {
    contracted: firedFirst(contracted),
    bidders: biddersOnly,
    fired: [...contracted, ...biddersOnly].filter((s) => s.signal === "FIRED"),
  };
  const supplierCount = contracted.length + biddersOnly.length;
  const firedCount = lists.fired.length;

  const q = query.trim().toLocaleLowerCase("mn");
  const matches = (s: SupplierItem) => q === "" || s.name.toLocaleLowerCase("mn").includes(q) || (s.register ?? "").toLocaleLowerCase("mn").includes(q);
  const found = lists[filter].filter(matches);
  const shown = showAll ? found : found.slice(0, FIRST_ROWS);
  const rest = found.length - shown.length;

  const choose = (next: Filter) => {
    setFilter(next);
    setShowAll(false);
  };
  /** Bring the list (or the network) into view, for a control that sits away from it. */
  const goTo = (action: () => void) => {
    action();
    requestAnimationFrame(() => {
      const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      listRef.current?.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "start" });
    });
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "contracted", label: "Гэрээтэй" },
    { key: "bidders", label: "Зөвхөн үнийн санал" },
    { key: "fired", label: "Дохиотой" },
  ];
  const tone = firedCount > 0 ? SIGNAL_TONE.attention : SIGNAL_TONE.quiet;

  return (
    <div>
      {/* The head: what this page lists and its totals on the left, the signal count on the right, on a band as wide as the window. */}
      <div className={cx(HOME_BLEED, "-mt-6 before:border-b before:border-line before:bg-surface sm:-mt-8")}>
        <div className="flex flex-wrap items-start gap-x-16 gap-y-10 pt-8 pb-10 sm:pt-12 sm:pb-14">
          <div className="grid min-w-0 flex-[1.1_1_440px] gap-8">{head}</div>

          <section aria-labelledby="signals" className={cx("box-border min-w-0 flex-[1_1_420px] overflow-hidden rounded-xl border-2 bg-surface shadow-float", tone.box)}>
            <div className={cx("flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 sm:px-7 sm:py-5", tone.head)}>
              <div className="flex items-center gap-3">
                <span className={cx("grid size-10 flex-none place-items-center rounded-full", tone.mark)}>
                  <tone.Icon aria-hidden="true" size={20} />
                </span>
                <div className="grid">
                  <h2 id="signals" className="m-0 text-h2">
                    Дохио
                  </h2>
                  <p className={cx("m-0 text-small tabular-nums", tone.sub)}>
                    {supplierCount} нийлүүлэгчээс {firedCount > 0 ? `${firedCount}-д илэрсэн` : "илэрсэн нь алга"}
                  </p>
                </div>
              </div>
              <NextLink
                href="/argachlal"
                className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-[2px] text-small font-semibold no-underline underline-offset-[3px] hover:underline", tone.how)}
              >
                Хэрхэн тооцдог вэ
                <ArrowRight aria-hidden="true" size={16} />
              </NextLink>
            </div>
            <div className="grid gap-5 px-4 py-5 sm:px-7 sm:py-6">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <p className="m-0 flex items-baseline gap-3">
                  <span className={cx("text-[clamp(3rem,5vw,4rem)] leading-none font-bold tracking-[-0.03em] tabular-nums", firedCount > 0 ? "text-honey-800" : "text-fg-muted")}>
                    {firedCount}
                  </span>
                  <span className="text-[15px] leading-[22px] font-semibold">дохио илэрсэн нийлүүлэгч</span>
                </p>
                <button type="button" className={BUTTON} onClick={() => goTo(() => { choose("fired"); setView("list"); })}>
                  <Filter aria-hidden="true" size={16} />
                  Дохиотойг шүүх
                </button>
              </div>
              <div className="grid gap-1.5 rounded-lg bg-slate-50 px-[18px] py-4">
                <span className="text-meta text-fg-muted">Нийлүүлэгч бүр дээр шалгадаг дохио</span>
                <span className="text-[15px] leading-[22px] font-semibold">{rule.title}</span>
                <span className="text-meta leading-5 text-fg-muted">{rule.detail}</span>
              </div>
              <p className="m-0 text-small leading-[22px] text-slate-800">{DISCLAIMER}</p>
            </div>
          </section>
        </div>
      </div>

      <div ref={listRef} className="grid scroll-mt-20 gap-6 pt-10">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          {view === "list" ? (
            <>
              <form role="search" className="grid min-w-0 flex-[1.4_1_320px] gap-1.5" onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="supplier-q" className="text-small font-semibold">
                  Нийлүүлэгч хайх
                </label>
                <div className="relative">
                  <Search aria-hidden="true" size={20} className="pointer-events-none absolute top-1/2 left-4 -mt-2.5 text-fg-muted" />
                  <input
                    id="supplier-q"
                    type="search"
                    className="box-border min-h-13 w-full rounded-lg border border-line-strong bg-surface pr-4 pl-[46px] font-[inherit] text-body text-fg placeholder:text-fg-muted placeholder:opacity-100"
                    placeholder="Компанийн нэр эсвэл регистрээр хайх"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </form>
              <div role="group" aria-label="Нийлүүлэгчийн жагсаалт" className={SEGMENTED_LIST}>
                {FILTERS.map(({ key, label }) => (
                  <button key={key} type="button" aria-pressed={filter === key} onClick={() => choose(key)} className={SEGMENTED_ITEM}>
                    {label}
                    <span className="font-normal text-fg-muted tabular-nums">
                      {q ? `${lists[key].filter(matches).length} / ` : null}
                      {lists[key].length}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {network ? (
            <div role="group" aria-label="Харагдац" className={cx(SEGMENTED_LIST, view === "network" && "ml-auto")}>
              <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={SEGMENTED_ITEM}>
                <List aria-hidden="true" size={16} />
                Жагсаалт
              </button>
              <button type="button" aria-pressed={view === "network"} onClick={() => setView("network")} className={SEGMENTED_ITEM}>
                <Waypoints aria-hidden="true" size={16} />
                Сүлжээ
              </button>
            </div>
          ) : null}
        </div>

        {view === "network" ? (
          network
        ) : (
          <>
            <p className="m-0 max-w-[760px] text-small leading-[22px] text-fg-muted">{NOTES[filter](lists[filter].length)}</p>

            {found.length === 0 ? (
              <p className="m-0 rounded-xl border border-dotted border-line-strong px-4 py-6 text-[15px] leading-[22px] text-fg-muted sm:px-7">
                {lists[filter].length === 0 ? EMPTY[filter] : "Энэ хайлтад тохирох нийлүүлэгч алга."}
              </p>
            ) : (
              <div className={TABLE}>
                {filter === "bidders" ? (
                  <>
                    <div aria-hidden="true" className={cx(TABLE_HEAD, GRID_BIDDERS, "md:grid")}>
                      <span>Нийлүүлэгч</span>
                      <span>Регистр</span>
                      <span>Үнийн санал</span>
                      <span>Илэрсэн дохио</span>
                      <span />
                    </div>
                    <ul className="m-0 list-none p-0">
                      {shown.map((s) => (
                        <BidderRow key={s.key} supplier={s} />
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <div aria-hidden="true" className={cx(TABLE_HEAD, GRID_RANKED, "lg:grid")}>
                      <span>№</span>
                      <span>Нийлүүлэгч</span>
                      <span>Гэрээ</span>
                      <span>Үнийн санал</span>
                      <span>Илэрсэн дохио</span>
                      <span className="text-right">Гэрээний дүн</span>
                      <span className="text-right">Хувь</span>
                    </div>
                    <ol className="m-0 list-none p-0">
                      {shown.map((s, i) => (
                        <RankedRow key={s.key} supplier={s} index={i} />
                      ))}
                    </ol>
                  </>
                )}
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-7">
                  <p className="m-0 text-small text-fg-muted tabular-nums" aria-live="polite">
                    {found.length} нийлүүлэгчээс 1–{shown.length}
                  </p>
                  {rest > 0 ? (
                    <button type="button" className={BUTTON} onClick={() => setShowAll(true)}>
                      Үлдсэн {rest} нийлүүлэгчийг үзүүлэх
                      <ChevronDown aria-hidden="true" size={16} />
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {networkCounts ? (
              <section aria-labelledby="network-teaser" className="mt-6 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-xl bg-ink p-6 text-on-ink sm:p-8">
                <div className="grid min-w-0 flex-[1_1_420px] gap-2">
                  <h2 id="network-teaser" className="m-0 text-h2">
                    Оролцооны сүлжээ
                  </h2>
                  <p className="m-0 max-w-[620px] text-[15px] leading-[22px] text-on-ink-muted">
                    Аль компани аль тендерт хамт оролцсон, хэн гэрээ байгуулсныг нэг зургаар. Холбоос нь зөрчил гэсэн үг биш.
                  </p>
                  <p className="m-0 text-small text-on-ink-muted tabular-nums">
                    {networkCounts.companies} компани · {networkCounts.projects} төсөл ба тендер · {networkCounts.links} холбоос
                  </p>
                </div>
                <button
                  type="button"
                  className="box-border inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border-0 bg-brand-on-ink px-5 font-[inherit] text-[15px] leading-[22px] font-semibold text-fg hover:brightness-110"
                  onClick={() => goTo(() => setView("network"))}
                >
                  Сүлжээгээр харах
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/** The head's signal panel takes the colour of what fired, as a supplier's own panel does (supplier-signals.tsx). */
const SIGNAL_TONE = {
  attention: {
    box: "border-honey-600",
    head: "bg-honey-100 text-honey-900",
    mark: "bg-honey-800 text-honey-50",
    sub: "text-honey-800",
    how: "text-honey-900",
    Icon: STATES.ATTENTION.Icon,
  },
  quiet: {
    box: "border-fg",
    head: "bg-ink text-on-ink",
    mark: "bg-ink-line text-on-ink",
    sub: "text-on-ink-muted",
    how: "text-brand-on-ink",
    Icon: STATES.NOT_FIRED.Icon,
  },
} as const;

const NOTES: Record<Filter, (count: number) => string> = {
  contracted: () =>
    "Бүртгэгдсэн гэрээний нийт дүнгээр эрэмбэлсэн; дохио илэрсэн нь дээр байрлана. Хувь нь бүртгэгдсэн гэрээний нийт дүнд эзлэх хэсэг; бүх гэрээ бүртгэгдээгүй тул зах зээлийн хувь биш.",
  bidders: (count) =>
    `Үнийн саналд нэр нь гарсан боловч гэрээ нь бүртгэгдээгүй ${count} компани, нэрээр эрэмбэлсэн. Гэрээ аваагүй гэсэн үг биш, гэрээ нь бүртгэгдээгүй байна.`,
  fired: () => `«${STATES.ATTENTION.label}» дохио илэрсэн нийлүүлэгчид. ${DISCLAIMER}`,
};

const EMPTY: Record<Filter, string> = {
  contracted: "Гэрээ бүртгэгдээгүй.",
  bidders: "Зөвхөн үнийн санал өгсөн компани алга.",
  fired: "Дохио илэрсэн нийлүүлэгч алга. Илрээгүй гэдэг нь зөрчилгүй гэсэн баталгаа биш.",
};

function Name({ supplier: s }: { supplier: SupplierItem }) {
  return (
    <h3 className="m-0 text-body font-semibold [overflow-wrap:anywhere]">
      <NextLink href={`/niiluulegch/${s.slug}`} className={ROW_LINK}>
        {s.name}
      </NextLink>
    </h3>
  );
}

/** What the signal found, in the list's own terms: the mark when it fired, a zero when it did not, and never a zero for one that could not be computed. */
function SignalCell({ status }: { status: SignalStatus }) {
  if (status === "FIRED") {
    const { Icon, label } = STATES.ATTENTION;
    return (
      <span className="box-border inline-flex h-7 items-center gap-1.5 rounded-md border border-honey-600 bg-honey-600 pr-2.5 pl-2 text-meta font-semibold whitespace-nowrap text-white tabular-nums">
        <Icon aria-hidden="true" size={14} className="flex-none" />
        {label} · 1
      </span>
    );
  }
  const { Icon, label } = STATES[status];
  return (
    <span className="inline-flex items-center gap-2 text-[15px] leading-[22px] text-fg-muted tabular-nums">
      <Icon aria-hidden="true" size={16} className="flex-none" />
      {status === "NOT_FIRED" ? "0" : <span className="text-meta">{label}</span>}
    </span>
  );
}

/** A supplier with a contract (or any with a fired signal): its place, counts, signal, total and share. */
function RankedRow({ supplier: s, index }: { supplier: SupplierItem; index: number }) {
  const fired = s.signal === "FIRED";
  const muted = fired ? "text-honey-800" : "text-fg-muted";
  const amount = BigInt(s.amountMnt);
  const hasContract = s.contractCount > 0;
  return (
    <li
      className={cx(
        "relative grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b px-4 py-4 sm:px-7 lg:items-center lg:gap-x-5 lg:py-[18px]",
        GRID_RANKED,
        fired ? "border-honey-200 bg-honey-50" : "border-line hover:bg-slate-50",
      )}
    >
      <span className={cx("text-[15px] leading-6 tabular-nums lg:leading-[22px]", muted)}>
        <span className="sr-only">Байр: </span>
        {hasContract ? String(s.rank).padStart(2, "0") : "–"}
      </span>
      <div className="grid min-w-0 gap-0.5">
        <Name supplier={s} />
        <span className={cx("text-meta tabular-nums", muted)}>{registerText(s)}</span>
      </div>
      <span className="col-start-2 flex items-baseline gap-x-1.5 lg:col-start-auto lg:flex-col lg:gap-0">
        <span className={CELL_LABEL}>Гэрээ: </span>
        <span className="text-body font-semibold tabular-nums">{s.contractCount}</span>
        {hasContract ? <span className={cx("text-meta", muted)}>{s.projectCount} төсөлд</span> : null}
      </span>
      <span className="col-start-2 text-body font-semibold tabular-nums lg:col-start-auto">
        <span className={CELL_LABEL}>Үнийн санал: </span>
        {s.bidCount}
      </span>
      <span className="col-start-2 flex items-center gap-x-1.5 lg:col-start-auto">
        <span className={CELL_LABEL}>Илэрсэн дохио: </span>
        <SignalCell status={s.signal} />
      </span>
      <span className="col-start-2 grid gap-2 lg:col-start-auto">
        <span className="text-body font-semibold whitespace-nowrap tabular-nums lg:text-right">
          <span className="sr-only">Гэрээний дүн: </span>
          {hasContract ? (
            <>
              <span title={formatMnt(amount)}>{formatMntCompact(amount)}</span>
              <span className="sr-only"> ({formatMnt(amount)})</span>
            </>
          ) : (
            <span className="font-normal text-fg-muted">Гэрээ бүртгэгдээгүй</span>
          )}
        </span>
        {hasContract ? (
          <span aria-hidden="true" className={cx("block h-1.5 overflow-hidden rounded-full", fired ? "bg-honey-200" : "bg-surface-muted")}>
            <span
              className={cx("td-grow block h-full rounded-full", fired ? "bg-honey-600" : "bg-brand")}
              style={{ width: `${s.barShare}%`, "--i": Math.min(index, 8) } as CSSProperties}
            />
          </span>
        ) : null}
      </span>
      <span className={cx("col-start-2 text-[15px] leading-[22px] tabular-nums lg:col-start-auto lg:text-right", fired ? "text-honey-800" : "text-slate-800")}>
        {hasContract ? (
          <>
            <span className={CELL_LABEL}>Нийт дүнд эзлэх хувь: </span>
            {formatPercent(s.share)}
          </>
        ) : null}
      </span>
    </li>
  );
}

/** A supplier that only bid: its register, its bids and its signal. */
function BidderRow({ supplier: s }: { supplier: SupplierItem }) {
  return (
    <li className={cx("relative box-border grid min-h-[60px] items-center gap-x-5 gap-y-1 border-b border-line px-4 py-3 hover:bg-slate-50 sm:px-7", GRID_BIDDERS)}>
      <Name supplier={s} />
      <span className="text-small text-fg-muted tabular-nums">{registerText(s)}</span>
      <span className="text-small font-semibold tabular-nums md:text-body md:font-semibold">
        <span className="font-normal text-fg-muted md:sr-only">Үнийн санал: </span>
        {s.bidCount}
      </span>
      <span className="flex items-center">
        <span className="sr-only">Илэрсэн дохио: </span>
        <SignalCell status={s.signal} />
      </span>
      <ChevronRight aria-hidden="true" size={16} className="hidden text-fg-muted md:block" />
    </li>
  );
}
