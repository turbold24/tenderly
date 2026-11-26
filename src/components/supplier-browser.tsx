"use client";

/**
 * The suppliers lists: those with a contract, ranked by contract total, and
 * those that only bid, as two tabs with a name search over both. Both lists
 * are in the server-rendered HTML; the tab and the search only hide rows.
 */
import NextLink from "next/link";
import { type CSSProperties, useState } from "react";
import type { SignalCategory } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { formatPercent } from "@/lib/format";
import { NO_REGISTER_SHORT } from "@/lib/labels";
import { Amount } from "./amount";
import { Badge, BadgeList } from "./badge";
import { SearchField } from "./field";

export type SupplierItem = {
  key: string;
  slug: string;
  name: string;
  register: string | null;
  contractCount: number;
  projectCount: number;
  bidCount: number;
  /** Digit string; "0" for a supplier that only bid. */
  amountMnt: string;
  /** Percent of the scope's recorded contract total, and of the largest supplier's total. */
  share: number;
  barShare: number;
  /** The category of its fired signal, if any. */
  fired: SignalCategory | null;
};

const ROW_LINK =
  "rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] hover:decoration-link hover:decoration-2";
const TAB =
  "inline-flex min-h-9 cursor-pointer items-center rounded-md border-0 bg-transparent px-3 font-[inherit] text-small font-medium text-fg-muted hover:text-fg aria-selected:bg-brand aria-selected:text-on-brand";

export function SupplierBrowser({ contracted, biddersOnly }: { contracted: SupplierItem[]; biddersOnly: SupplierItem[] }) {
  const [tab, setTab] = useState<"contracted" | "bidders">("contracted");
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase("mn");
  const matches = (s: SupplierItem) => q === "" || s.name.toLocaleLowerCase("mn").includes(q);
  const shownContracted = contracted.filter(matches);
  const shownBidders = biddersOnly.filter(matches);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="tablist" aria-label="Нийлүүлэгчийн жагсаалт" className="inline-flex rounded-lg border border-line bg-surface p-1">
          <button type="button" role="tab" id="tab-contracted" aria-selected={tab === "contracted"} aria-controls="panel-contracted" onClick={() => setTab("contracted")} className={TAB}>
            Гэрээтэй ({q ? `${shownContracted.length} / ` : ""}{contracted.length})
          </button>
          <button type="button" role="tab" id="tab-bidders" aria-selected={tab === "bidders"} aria-controls="panel-bidders" onClick={() => setTab("bidders")} className={TAB}>
            Зөвхөн үнийн санал ({q ? `${shownBidders.length} / ` : ""}{biddersOnly.length})
          </button>
        </div>
        <form role="search" className="w-full sm:w-80" onSubmit={(e) => e.preventDefault()}>
          <SearchField id="supplier-q" label="Нийлүүлэгч хайх" placeholder="Компанийн нэрээр хайх" value={query} onChange={setQuery} />
        </form>
      </div>

      <section id="panel-contracted" role="tabpanel" aria-labelledby="tab-contracted" hidden={tab !== "contracted"} className="grid gap-3">
        <p className="m-0 max-w-[75ch] text-small text-fg-muted">
          Бүртгэгдсэн гэрээний нийт дүнгээр эрэмбэлсэн. Хувь нь бүртгэгдсэн гэрээний нийт дүнд эзлэх хэсэг; бүх гэрээ
          бүртгэгдээгүй тул зах зээлийн хувь биш.
        </p>
        {contracted.length === 0 ? (
          <Empty>Гэрээ бүртгэгдээгүй.</Empty>
        ) : shownContracted.length === 0 ? (
          <Empty>Энэ хайлтад тохирох нийлүүлэгч алга.</Empty>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[2.5rem_minmax(0,1fr)_10rem_4rem] gap-4 border-b border-line bg-surface-muted px-6 py-2.5 text-caption tracking-wider text-fg-muted uppercase md:grid"
            >
              <span>№</span>
              <span>Нийлүүлэгч</span>
              <span className="text-right">Гэрээний дүн</span>
              <span className="text-right">Хувь</span>
            </div>
            <ol className="m-0 list-none p-0">
              {shownContracted.map((s) => {
                const rank = contracted.indexOf(s) + 1;
                return (
                  <li
                    key={s.key}
                    className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-line px-4 py-3 first:border-t-0 hover:bg-surface-muted sm:px-6 md:grid-cols-[2.5rem_minmax(0,1fr)_10rem_4rem] md:items-center"
                  >
                    <span
                      className={cx(
                        "grid size-7 place-items-center rounded-md text-caption tabular-nums",
                        rank <= 3 ? "bg-brand text-on-brand" : "bg-surface-muted text-fg-muted",
                      )}
                    >
                      {rank}
                    </span>
                    <div className="grid gap-2">
                      <Name supplier={s} />
                      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-surface-muted">
                        <span className="td-grow block h-full rounded-full bg-brand" style={{ width: `${s.barShare}%`, "--i": Math.min(rank - 1, 8) } as CSSProperties} />
                      </span>
                      <Meta supplier={s} />
                    </div>
                    <span className="col-start-2 md:col-start-auto md:text-right">
                      <Amount value={BigInt(s.amountMnt)} compact />
                    </span>
                    <span className="col-start-2 text-small text-fg-muted tabular-nums md:col-start-auto md:text-right">{formatPercent(s.share)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>

      <section id="panel-bidders" role="tabpanel" aria-labelledby="tab-bidders" hidden={tab !== "bidders"} className="grid gap-3">
        <p className="m-0 max-w-[75ch] text-small text-fg-muted">
          Үнийн саналд нэр нь гарсан боловч гэрээ нь бүртгэгдээгүй {biddersOnly.length} компани. Гэрээ аваагүй гэсэн үг биш,
          гэрээ нь бүртгэгдээгүй байна.
        </p>
        {shownBidders.length === 0 ? (
          <Empty>{biddersOnly.length === 0 ? "Зөвхөн үнийн санал өгсөн компани алга." : "Энэ хайлтад тохирох нийлүүлэгч алга."}</Empty>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {shownBidders.map((s) => (
              <li key={s.key} className="relative grid content-start gap-1 rounded-xl border border-line bg-surface px-4 py-3 shadow-card hover:border-line-strong">
                <Name supplier={s} />
                <Meta supplier={s} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="m-0 rounded-xl border border-line bg-surface p-4 text-fg-muted shadow-card sm:p-6">{children}</p>;
}

function Name({ supplier: s }: { supplier: SupplierItem }) {
  return (
    <h3 className="m-0 text-body font-semibold">
      <NextLink href={`/niiluulegch/${s.slug}`} className={ROW_LINK}>
        {s.name}
      </NextLink>
    </h3>
  );
}

function Meta({ supplier: s }: { supplier: SupplierItem }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="m-0 text-small text-fg-muted">
        {s.register ? `РД ${s.register}` : NO_REGISTER_SHORT} · Гэрээ: {s.contractCount} · Гэрээтэй төсөл: {s.projectCount} · Үнийн
        санал: {s.bidCount}
      </p>
      {s.fired ? <BadgeList>{[<Badge key="category" state={s.fired} />]}</BadgeList> : null}
    </div>
  );
}
