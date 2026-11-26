import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Amount } from "@/components/amount";
import { Tag } from "@/components/badge";
import { CARD } from "@/components/card";
import { Link } from "@/components/link";
import { Signals } from "@/components/signals";
import { SourceLink, SourceList } from "@/components/source-list";
import { BlockTitle, Facts, FactsFoot } from "@/components/step-card";
import { getLatestImportRun, getSupplierRows } from "@/lib/data/queries";
import { type Supplier, type SupplierBid, buildSuppliers, supplierSources } from "@/lib/data/suppliers";
import { formatDate } from "@/lib/format";
import { EVALUATION_STATUS, MISSING, NO_REGISTER } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

async function getSupplier(slug: string): Promise<Supplier | null> {
  const wanted = safeDecode(slug);
  const suppliers = buildSuppliers(await getSupplierRows());
  return suppliers.find((s) => s.identity.slug === wanted || s.identity.slug === slug) ?? null;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const supplier = await getSupplier((await params).slug);
  return { title: supplier ? supplier.name : "Нийлүүлэгч олдсонгүй" };
}

export default async function SupplierPage({ params }: Props) {
  const supplier = await getSupplier((await params).slug);
  if (!supplier) notFound();
  const sources = supplierSources(supplier);
  const { signal } = supplier;
  const asOf = formatDate((await getLatestImportRun())?.asOfDate);

  return (
    <div className="grid max-w-4xl gap-8">
      <div className="grid gap-2">
        <p className="m-0">
          <Link href="/niiluulegch" block>
            Бүх нийлүүлэгч рүү буцах
          </Link>
        </p>
        <h1 className="m-0 text-h1 break-words">{supplier.name}</h1>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">
          {supplier.identity.register ? `Регистрийн дугаар: ${supplier.identity.register}` : NO_REGISTER}
        </p>
        {supplier.names.length > 1 ? (
          <p className="m-0 text-small text-fg-muted">Баримтад бичигдсэн нэрс: {supplier.names.join("; ")}</p>
        ) : null}
      </div>

      <section aria-labelledby="supplier-totals" className="grid gap-3">
        <h2 id="supplier-totals" className="sr-only">
          Нийт дүн
        </h2>
        <dl className="m-0 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Гэрээ" value={<span className="text-amount-lg tabular-nums">{supplier.contracts.length}</span>} note={`${supplier.projectCount} төсөлд`} />
          <Stat
            label="Гэрээний нийт дүн"
            value={
              supplier.contracts.length > 0 ? (
                <Amount value={supplier.contractAmountMnt} size="lg" />
              ) : (
                <span className="text-small text-fg-muted">Гэрээ бүртгэгдээгүй</span>
              )
            }
          />
          <Stat label="Үнийн санал" value={<span className="text-amount-lg tabular-nums">{supplier.bids.length}</span>} note="оролцсон тендерт" />
        </dl>
        <p className="m-0 text-small text-fg-muted">
          Зөвхөн Tenderly-д бүртгэгдсэн гэрээ, үнийн санал. Энэ компанийн бүх гэрээ биш.
        </p>
      </section>

      <section aria-labelledby="contracts" className="grid gap-4">
        <h2 id="contracts" className="m-0 text-h2">
          Гэрээ
        </h2>
        {supplier.contracts.length === 0 ? (
          <p className={`${CARD} m-0 text-fg-muted`}>Энэ нийлүүлэгчид бүртгэгдсэн гэрээ алга.</p>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {supplier.contracts.map((c) => (
              <li key={c.id} className={`${CARD} grid gap-3`}>
                <BlockTitle aside={<span className="text-small text-fg-muted">{c.project.id}</span>}>
                  <Link href={`/tusul/${c.project.slug}`}>{c.project.name}</Link>
                </BlockTitle>
                <Facts
                  rows={[
                    ["Гэрээний дүн", <Amount key="amount" value={c.amountMnt} />],
                    ["Баримтад бичигдсэн нэр", supplier.names.length > 1 ? c.supplierName : null],
                    ["Тендер", c.tenderId ?? <Missing key="tender" />],
                    ["Байгуулсан огноо", formatDate(c.signedAt) ?? <Missing key="signed" />],
                  ]}
                />
                <FactsFoot status={c.verificationStatus}>
                  <SourceLink document={c.sourceDocument} page={c.sourcePage} label="Гэрээ" />
                </FactsFoot>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="bids" className="grid gap-4">
        <h2 id="bids" className="m-0 text-h2">
          Оролцсон тендер
        </h2>
        {supplier.bids.length === 0 ? (
          <p className={`${CARD} m-0 text-fg-muted`}>Энэ нийлүүлэгчийн үнийн санал бүртгэгдээгүй.</p>
        ) : (
          <div className={CARD}>
            <SupplierBidTable bids={supplier.bids} />
          </div>
        )}
      </section>

      <Signals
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

      {supplier.similar.length > 0 ? (
        <section aria-labelledby="similar" className="grid gap-4">
          <div className="grid gap-1">
            <h2 id="similar" className="m-0 text-h2">
              Төстэй нэртэй нийлүүлэгч
            </h2>
            <p className="m-0 max-w-[65ch] text-small text-fg-muted">
              Нэр нь зөвхөн «ХХК» зэрэг хэлбэрийн үг, цэг тэмдгээр ялгаатай. Нэг компани мөн эсэх нь баталгаажаагүй тул
              нэгтгээгүй.
            </p>
          </div>
          <ul className={`${CARD} m-0 grid list-none gap-2`}>
            {supplier.similar.map((o) => (
              <li key={o.slug}>
                <Link href={`/niiluulegch/${o.slug}`}>{o.name}</Link>
                <span className="text-small text-fg-muted">
                  {" "}
                  · Гэрээ: {o.contractCount} · Үнийн санал: {o.bidCount}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {sources.size > 0 ? <SourceList id="sources" title="Эх сурвалж" documents={[...sources.values()]} /> : null}
    </div>
  );
}

function Missing() {
  return <span className="font-normal text-fg-muted">{MISSING}</span>;
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className={`${CARD} grid content-start gap-1 sm:p-4`}>
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="m-0">{value}</dd>
      {note ? <dd className="m-0 text-[13px] leading-[18px] text-fg-muted">{note}</dd> : null}
    </div>
  );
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
              <span className="block text-[13px] leading-[18px] font-normal text-fg-muted break-all">
                Тендер: {b.tender.tenderCode ?? b.tender.id}
                {b.tender.verificationStatus === "UNVERIFIED" ? " · баталгаажаагүй холбоос" : null}
              </span>
              <span className="block text-[13px] leading-[18px] font-normal">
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
