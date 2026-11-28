import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Amount } from "@/components/amount";
import { Tag } from "@/components/badge";
import { BidNetwork } from "@/components/bid-network";
import { card } from "@/components/card";
import { Link } from "@/components/link";
import { StatTile, StatTiles } from "@/components/page-head";
import { Signals } from "@/components/signals";
import { SourceLink, SourceList } from "@/components/source-list";
import { BlockTitle, Facts, FactsFoot } from "@/components/step-card";
import { egoNetwork, supplierNodeId } from "@/lib/data/bid-network";
import { getBidNetwork } from "@/lib/data/network";
import { getLatestImportRun, getSupplierRows } from "@/lib/data/queries";
import { type Supplier, type SupplierBid, buildSuppliers, supplierSources } from "@/lib/data/suppliers";
import { getUnit, unitLabel } from "@/lib/districts";
import { formatDate, formatPercent } from "@/lib/format";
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
  const CHIP = "rounded-md bg-surface-muted px-2 py-1";
  // Its neighbourhood in the country-wide network; drawn only when there is someone or something beside it.
  const focus = supplierNodeId(supplier);
  const ego = egoNetwork(await getBidNetwork("all"), focus);
  const showEgo = ego !== null && (ego.suppliers.length > 1 || ego.projects.length > 1);

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <p className="m-0">
          <Link href="/niiluulegch" block>
            Бүх нийлүүлэгч рүү буцах
          </Link>
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-caption font-medium text-fg-muted">
          <li className="rounded-md bg-brand-soft px-2 py-1 text-link">{hasContract ? "Гэрээтэй" : "Зөвхөн үнийн санал"}</li>
          {districts.map((d) => (
            <li key={d.code} className={CHIP}>
              {unitLabel(d)}
            </li>
          ))}
          <li className={CHIP}>
            {supplier.identity.register
              ? `РД ${supplier.identity.register}${supplier.registerByName ? ` · ${REGISTER_BY_NAME_SHORT}` : ""}`
              : NO_REGISTER_SHORT}
          </li>
        </ul>
        <h1 className="m-0 text-h1 break-words">{supplier.name}</h1>
        <p className="m-0 max-w-prose text-small text-fg-muted">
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
        <StatTiles className={hasContract ? "grid-cols-2 sm:grid-cols-2 lg:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}>
          <StatTile label="Гэрээ" value={supplier.contracts.length} note={hasContract ? `${supplier.projectCount} төсөлд` : undefined} />
          <StatTile
            label="Гэрээний нийт дүн"
            value={hasContract ? <Amount value={supplier.contractAmountMnt} size="lg" compact /> : <span className="text-small font-normal text-fg-muted">Гэрээ бүртгэгдээгүй</span>}
          />
          <StatTile label="Үнийн санал" value={supplier.bids.length} note="оролцсон тендерт" />
          {hasContract ? <StatTile label="Нийт дүнд эзлэх хувь" value={formatPercent(share)} note="бүртгэгдсэн гэрээнээс" /> : null}
        </StatTiles>
        <p className="m-0 text-small text-fg-muted">
          Зөвхөн Tenderly-д бүртгэгдсэн гэрээ, үнийн санал. Энэ компанийн бүх гэрээ биш.
        </p>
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="grid min-w-0 gap-8">
          <section aria-labelledby="contracts" className="grid gap-4">
            <h2 id="contracts" className="m-0 text-h2">
              Гэрээ
            </h2>
            {supplier.contracts.length === 0 ? (
              <p className={card("m-0 text-fg-muted")}>Энэ нийлүүлэгчид бүртгэгдсэн гэрээ алга.</p>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0">
                {supplier.contracts.map((c) => (
                  <li key={c.id} className={card("grid gap-3")}>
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
              <p className={card("m-0 text-fg-muted")}>Энэ нийлүүлэгчийн үнийн санал бүртгэгдээгүй.</p>
            ) : (
              <div className={card()}>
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

          {sources.size > 0 ? <SourceList id="sources" title="Эх сурвалж" documents={[...sources.values()]} /> : null}
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-22">
          <div className="grid gap-2 rounded-xl bg-ink p-5 text-on-ink shadow-card">
            <p className="m-0 text-caption font-normal text-on-ink-muted">Гэрээний нийт дүн</p>
            {hasContract ? (
              <>
                <p className="m-0 text-amount-lg tabular-nums">
                  <Amount value={supplier.contractAmountMnt} size="lg" />
                </p>
                <span aria-hidden="true" className="mt-1 block h-2 overflow-hidden rounded-full bg-ink-line">
                  <span className="block h-full rounded-full bg-brand-on-ink" style={{ width: `${Math.min(share, 100)}%` }} />
                </span>
                <p className="m-0 text-caption font-normal text-on-ink-muted">Бүртгэгдсэн бүх гэрээний дүнгийн {formatPercent(share)}</p>
              </>
            ) : (
              <p className="m-0 text-small text-on-ink-muted">Гэрээ бүртгэгдээгүй</p>
            )}
          </div>
          <section aria-labelledby="similar" className={card("grid gap-2", { pad: "md" })}>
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
              <p className="m-0 text-small text-fg-muted">Ийм нийлүүлэгч алга.</p>
            )}
          </section>
        </aside>
      </div>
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
