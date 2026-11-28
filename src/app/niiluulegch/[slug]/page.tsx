import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Amount } from "@/components/amount";
import { Badge, Tag } from "@/components/badge";
import { BidNetwork } from "@/components/bid-network";
import { card } from "@/components/card";
import { HOME_BLEED } from "@/components/home-hero";
import { Link } from "@/components/link";
import { type SectionLink, SectionNav } from "@/components/section-nav";
import { SourceLink } from "@/components/source-list";
import { SupplierSignals } from "@/components/supplier-signals";
import { egoNetwork, supplierNodeId } from "@/lib/data/bid-network";
import { getBidNetwork } from "@/lib/data/network";
import { getLatestImportRun, getSupplierRows } from "@/lib/data/queries";
import { type Supplier, type SupplierBid, buildSuppliers, supplierSources } from "@/lib/data/suppliers";
import { cx } from "@/lib/cx";
import { getUnit, unitLabel } from "@/lib/districts";
import { formatDate, formatMnt, formatPercent } from "@/lib/format";
import { STATES } from "@/lib/states";
import { ArrowLeft, ArrowRight } from "lucide-react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { EVALUATION_STATUS, MISSING, NO_REGISTER, NETWORK_ORGANIZER_NOTE, NO_REGISTER_SHORT, REGISTER_BY_NAME, REGISTER_BY_NAME_SHORT } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

/** The supplier, and the recorded contract total of every supplier (what its share is a share of). */
async function getSupplier(slug: string): Promise<{ supplier: Supplier; totalMnt: bigint } | null> {
  const wanted = safeDecode(slug);
  const suppliers = buildSuppliers(await getSupplierRows("all"));
  const supplier = suppliers.find((s) => s.identity.slug === wanted || s.identity.slug === slug);
  return supplier ? { supplier, totalMnt: suppliers.reduce((sum, s) => sum + s.contractAmountMnt, 0n) } : null;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getSupplier((await params).slug);
  return { title: found ? found.supplier.name : "Нийлүүлэгч олдсонгүй" };
}

export default async function SupplierPage({ params }: Props) {
  const found = await getSupplier((await params).slug);
  if (!found) notFound();
  const { supplier, totalMnt } = found;
  const sources = supplierSources(supplier);
  const { signal } = supplier;
  const asOf = formatDate((await getLatestImportRun())?.asOfDate);
  const hasContract = supplier.contracts.length > 0;
  // Tenths of a percent of every recorded contract.
  const share = totalMnt === 0n ? 0 : Number((supplier.contractAmountMnt * 1000n) / totalMnt) / 10;
  const districts = [
    ...new Set([...supplier.contracts.map((c) => c.project.districtCode), ...supplier.bids.map((b) => b.tender.project.districtCode)]),
  ].flatMap((code) => getUnit(code) ?? []);
  const CHIP = "inline-flex min-h-7 items-center rounded-md bg-surface-muted px-2.5 text-slate-800";
  // Its neighbourhood in the country-wide network; drawn only when there is someone or something beside it.
  const focus = supplierNodeId(supplier);
  const ego = egoNetwork(await getBidNetwork("all"), focus);
  const showEgo = ego !== null && (ego.suppliers.length > 1 || ego.projects.length > 1);
  const fired = signal.status === "FIRED";
  // The sections below the head, as links to them.
  const sections: SectionLink[] = [
    { id: "signals", label: "Дохио", count: 1 },
    { id: "contracts", label: "Гэрээ", count: supplier.contracts.length },
    { id: "bids", label: "Оролцсон тендер", count: supplier.bids.length },
    ...(showEgo ? [{ id: "network", label: "Өрсөлдөгчдийн сүлжээ" }] : []),
    ...(sources.size > 0 ? [{ id: "sources", label: "Эх сурвалж" }] : []),
  ];

  return (
    <div>
      {/* The head: who this is and its totals on the left, its signals on the right, on a band as wide as the window. */}
      <div className={cx(HOME_BLEED, "-mt-6 before:bg-surface sm:-mt-8")}>
        <div className="flex flex-wrap items-start gap-x-16 gap-y-10 pt-4 pb-10 sm:pt-8 sm:pb-14">
          <div className="grid min-w-0 flex-[1_1_440px] gap-8">
            <div className="grid gap-4">
              <NextLink
                href="/niiluulegch"
                className="inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-[2px] text-small font-semibold text-link no-underline hover:underline hover:underline-offset-[3px]"
              >
                <ArrowLeft aria-hidden="true" size={16} />
                Бүх нийлүүлэгч
              </NextLink>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-meta font-medium">
                <li className="inline-flex min-h-7 items-center rounded-md bg-brand-soft px-2.5 text-teal-800">{hasContract ? "Гэрээтэй" : "Зөвхөн үнийн санал"}</li>
                {districts.map((d) => (
                  <li key={d.code} className={CHIP}>
                    {unitLabel(d)}
                  </li>
                ))}
                <li className={cx(CHIP, "tabular-nums")}>
                  {supplier.identity.register
                    ? `РД ${supplier.identity.register}${supplier.registerByName ? ` · ${REGISTER_BY_NAME_SHORT}` : ""}`
                    : NO_REGISTER_SHORT}
                </li>
                {fired ? (
                  <li className="box-border inline-flex min-h-7 items-center gap-1.5 rounded-md border border-attention-border bg-attention-bg pr-2.5 pl-2 font-semibold text-attention-text">
                    <STATES.ATTENTION.Icon aria-hidden="true" size={14} className="flex-none" />
                    {STATES.ATTENTION.label} · 1 дохио
                  </li>
                ) : null}
              </ul>
              <h1 className="m-0 text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.1] font-bold tracking-[-0.025em] [overflow-wrap:anywhere]">{supplier.name}</h1>
              <p className="m-0 max-w-prose text-body text-fg-muted tabular-nums">
                {supplier.identity.register ? `Регистрийн дугаар: ${supplier.identity.register}` : NO_REGISTER}
              </p>
              {supplier.registerByName ? (
                <p className="m-0 max-w-prose text-small text-fg-muted">
                  {REGISTER_BY_NAME}{" "}
                  {supplier.registerSources.map((document) => (
                    <SourceLink key={document.id} document={document} label="Улсын бүртгэлийн мэдээлэл" />
                  ))}
                </p>
              ) : null}
              {supplier.names.length > 1 ? (
                <p className="m-0 text-small text-fg-muted">Баримтад бичигдсэн нэрс: {supplier.names.join("; ")}</p>
              ) : null}
            </div>

            <section aria-labelledby="supplier-totals" className="grid gap-3">
              <h2 id="supplier-totals" className="sr-only">
                Нийт дүн
              </h2>
              <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(130px,100%),1fr))] gap-x-6 gap-y-5 border-y border-line py-6">
                <Stat label="Гэрээ" value={supplier.contracts.length} note={hasContract ? `${supplier.projectCount} төсөлд` : undefined} />
                <Stat
                  label="Гэрээний нийт дүн"
                  value={hasContract ? <Amount value={supplier.contractAmountMnt} size="lg" compact /> : <span className="text-small font-normal text-fg-muted">Гэрээ бүртгэгдээгүй</span>}
                  note={hasContract ? formatMnt(supplier.contractAmountMnt) : undefined}
                />
                <Stat label="Үнийн санал" value={supplier.bids.length} note="оролцсон тендерт" />
                {hasContract ? <Stat label="Нийт дүнд эзлэх хувь" value={formatPercent(share)} note="бүртгэгдсэн гэрээнээс" /> : null}
              </dl>
              <p className="m-0 text-meta text-fg-muted">Зөвхөн Tenderly-д бүртгэгдсэн гэрээ, үнийн санал. Энэ компанийн бүх гэрээ биш.</p>
            </section>
          </div>

          <div className="min-w-0 flex-[1.15_1_480px]">
            <SupplierSignals
              signals={[
                {
                  id: signal.ruleId,
                  ruleId: signal.ruleId,
                  status: signal.status,
                  category: signal.category,
                  inputs: { ...signal.inputs, reason: signal.reason, evidence: signal.evidence },
                  basedOnUnverified: signal.basedOnUnverified,
                  unverifiedSourceIds: signal.unverifiedSourceIds,
                },
              ]}
              sources={sources}
              context={{ subject: { kind: "supplier", name: supplier.name, id: supplier.identity.register }, asOf }}
            />
          </div>
        </div>
      </div>

      <SectionNav label="Хуудасны хэсгүүд" sections={sections} />

      <div className="mt-10 grid gap-8 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="grid min-w-0 gap-12">
          <section aria-labelledby="contracts" className="grid gap-4">
            <h2 id="contracts" className="m-0 text-amount-lg">
              Гэрээ
            </h2>
            {supplier.contracts.length === 0 ? (
              <p className={EMPTY}>Энэ нийлүүлэгчид бүртгэгдсэн гэрээ алга.</p>
            ) : (
              <ul className="m-0 grid list-none gap-4 p-0">
                {supplier.contracts.map((c) => (
                  <li key={c.id} className={card("grid gap-5 sm:px-7")}>
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                      <div className="grid min-w-0 gap-1">
                        <span className="text-meta text-fg-muted tabular-nums">{c.project.id}</span>
                        <h3 className="m-0 text-[18px] leading-[26px] font-semibold break-words">
                          <NextLink
                            href={`/tusul/${c.project.slug}`}
                            className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] hover:decoration-link hover:decoration-2"
                          >
                            {c.project.name}
                          </NextLink>
                        </h3>
                      </div>
                      <Amount value={c.amountMnt} className="flex-none text-[22px] leading-7 font-bold tracking-[-0.01em]" />
                    </div>
                    <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))] gap-x-6 gap-y-4 border-y border-line py-4">
                      <Fact label="Тендер">{c.tenderId ?? <Missing />}</Fact>
                      <Fact label="Байгуулсан огноо">{formatDate(c.signedAt) ?? <Missing />}</Fact>
                      {supplier.names.length > 1 ? <Fact label="Баримтад бичигдсэн нэр">{c.supplierName}</Fact> : null}
                      <Fact label="Баталгаажилт" gap>
                        <Badge state={c.verificationStatus} />
                      </Fact>
                    </dl>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                      <span className="min-w-0 text-small text-fg-muted">
                        <SourceLink document={c.sourceDocument} page={c.sourcePage} />
                      </span>
                      <NextLink
                        href={`/tusul/${c.project.slug}#signals`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] text-small font-semibold text-link no-underline hover:underline hover:underline-offset-[3px]"
                      >
                        Төслийн дохиог үзэх
                        <ArrowRight aria-hidden="true" size={16} />
                      </NextLink>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="bids" className="grid gap-4">
            <h2 id="bids" className="m-0 text-amount-lg">
              Оролцсон тендер
            </h2>
            {supplier.bids.length === 0 ? (
              <p className={EMPTY}>Энэ нийлүүлэгчийн үнийн санал бүртгэгдээгүй.</p>
            ) : (
              <div className={card()}>
                <SupplierBidTable bids={supplier.bids} />
              </div>
            )}
          </section>

          {showEgo ? (
            <BidNetwork network={ego} focus={focus} heading="Өрсөлдөгчдийн сүлжээ">
              <p className="m-0">
                Голд нь энэ компани. Түүнийг тойрсон дөрвөлжин нь оролцсон төсөл, тендер; бусад дугуй нь тэдгээрт хамт оролцсон компани. Хамт оролцсон нь
                зөрчил гэсэн үг биш.
              </p>
              {ego.suppliers.some((s) => s.slug === null) || ego.projects.some((p) => p.kind === "tender") ? <p className="m-0">{NETWORK_ORGANIZER_NOTE}</p> : null}
            </BidNetwork>
          ) : null}
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-34">
          <div className="grid gap-2.5 rounded-xl bg-ink p-6 text-on-ink">
            <p className="m-0 text-meta text-on-ink-muted">Гэрээний нийт дүн</p>
            {hasContract ? (
              <>
                <p className="m-0">
                  <Amount value={supplier.contractAmountMnt} className="text-[26px] leading-8 font-bold tracking-[-0.01em]" />
                </p>
                <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-ink-line">
                  <span className="block h-full min-w-1 rounded-full bg-brand-on-ink" style={{ width: `${Math.min(share, 100)}%` }} />
                </span>
                <p className="m-0 text-meta text-on-ink-muted">Бүртгэгдсэн бүх гэрээний дүнгийн {formatPercent(share)}</p>
              </>
            ) : (
              <p className="m-0 text-small text-on-ink-muted">Гэрээ бүртгэгдээгүй</p>
            )}
          </div>
          {sources.size > 0 ? (
            <section aria-labelledby="sources" className="grid gap-2 rounded-xl border border-line bg-surface p-6">
              <h2 id="sources" className="m-0 text-h4">
                Эх сурвалж
              </h2>
              <ul className="m-0 grid list-none gap-3 p-0">
                {[...sources.values()].map((d) => (
                  <li key={d.id} className="grid gap-1 border-t border-line pt-3 first:border-t-0 first:pt-0">
                    <span className="text-control font-normal break-words">
                      <Link href={d.url} external>
                        {d.title}
                      </Link>
                    </span>
                    <span className="text-meta text-fg-muted tabular-nums">
                      {d.publisher} · Татсан: {formatDate(d.retrievedAt)}
                      {d.archiveUrl ? (
                        <>
                          {" · "}
                          <Link href={d.archiveUrl} external>
                            Архивын хуулбар
                          </Link>
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section aria-labelledby="similar" className="grid gap-2 rounded-xl border border-line bg-surface p-6">
            <h2 id="similar" className="m-0 text-h4">
              Төстэй нэртэй нийлүүлэгч
            </h2>
            <p className="m-0 text-small text-fg-muted">
              Нэр нь зөвхөн «ХХК» зэрэг хэлбэрийн үг, цэг тэмдгээр ялгаатай. Нэг компани мөн эсэх нь баталгаажаагүй тул
              нэгтгээгүй.
            </p>
            {supplier.similar.length > 0 ? (
              <ul className="m-0 grid list-none gap-2 p-0">
                {supplier.similar.map((o) => (
                  <li key={o.slug} className="grid gap-0.5 border-t border-line pt-2">
                    <Link href={`/niiluulegch/${o.slug}`}>{o.name}</Link>
                    <span className="text-small text-fg-muted">
                      Гэрээ: {o.contractCount} · Үнийн санал: {o.bidCount}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-small text-slate-800">Ийм нийлүүлэгч алга.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

/** A section with nothing recorded: a dotted outline, not a card. */
const EMPTY = "m-0 rounded-xl border border-dotted border-line-strong px-4 py-6 text-control font-normal text-fg-muted sm:px-7";

/** One total in the head: label, figure, and what it counts. */
function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="text-meta text-fg-muted">{label}</dt>
      <dd className="m-0 text-amount-lg tabular-nums">{value}</dd>
      {note ? <dd className="m-0 text-meta text-fg-muted tabular-nums">{note}</dd> : null}
    </div>
  );
}

/** One fact of a contract: label over value. `gap` leaves room above a badge. */
function Fact({ label, gap = false, children }: { label: string; gap?: boolean; children: ReactNode }) {
  return (
    <div className={cx("grid content-start justify-items-start", gap ? "gap-1.5" : "gap-0.5")}>
      <dt className="text-meta text-fg-muted">{label}</dt>
      <dd className="m-0 text-amount break-words tabular-nums">{children}</dd>
    </div>
  );
}

function Missing() {
  return <span className="font-normal text-fg-muted">{MISSING}</span>;
}

function Result({ bid }: { bid: SupplierBid }) {
  if (bid.isWinner) return <Tag kind="winner" />;
  if (bid.evaluationStatus === "ELIMINATED") return <Tag kind="eliminated" />;
  return <span className="text-small text-fg-muted">{EVALUATION_STATUS[bid.evaluationStatus]}</span>;
}

/** The supplier's bids, one row per tender; same responsive table as a tender's bid list. */
function SupplierBidTable({ bids }: { bids: SupplierBid[] }) {
  const won = bids.filter((b) => b.isWinner).length;
  return (
    <table className="td-bids" role="table">
      <caption>
        {bids.length} үнийн санал, {won} нь шалгарсан
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            Төсөл, тендер
          </th>
          <th scope="col" role="columnheader">
            Үнэлгээ
          </th>
          <th scope="col" role="columnheader" className="td-bids__price">
            Үнийн санал
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {bids.map((b) => (
          <tr key={b.id} role="row">
            <td role="cell" className="td-bids__supplier">
              <Link href={`/tusul/${b.tender.project.slug}`} className="break-words">
                {b.tender.project.name}
              </Link>
              <span className="block text-meta text-fg-muted break-all">
                Тендер: {b.tender.tenderCode ?? b.tender.id}
                {b.tender.verificationStatus === "UNVERIFIED" ? " · баталгаажаагүй холбоос" : null}
              </span>
              <span className="block text-meta">
                <SourceLink document={b.sourceDocument} />
              </span>
            </td>
            <td role="cell" className="td-bids__status">
              <Result bid={b} />
            </td>
            <td role="cell" className="td-bids__price" data-label="Үнийн санал">
              <Amount value={b.priceMnt} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
