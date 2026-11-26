import NextLink from "next/link";
import type { CSSProperties } from "react";
import { Amount } from "@/components/amount";
import { Badge, BadgeList } from "@/components/badge";
import { getSupplierRows } from "@/lib/data/queries";
import { type Supplier, buildSuppliers } from "@/lib/data/suppliers";
import { type District, scopeLabel } from "@/lib/districts";
import { formatPercent } from "@/lib/format";
import { DISCLAIMER, NO_REGISTER_SHORT } from "@/lib/labels";

const ROW = "relative grid gap-x-6 gap-y-2 border-t border-line px-4 py-3 first:border-t-0 hover:bg-surface-muted sm:px-6";
const ROW_LINK =
  "rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] hover:decoration-link hover:decoration-2";
const LIST = "m-0 list-none overflow-hidden rounded-xl border border-line bg-surface shadow-card p-0";

/** Tenths of a percent of `whole`, from whole tögrög. */
function shareOf(part: bigint, whole: bigint): number {
  return whole === 0n ? 0 : Number((part * 1000n) / whole) / 10;
}

/**
 * The suppliers of one district, or of the whole city. Amounts, counts and
 * shares are those of the scope. The signal is always the city-wide one, so
 * a supplier carries the same signal here as on its own page.
 */
export async function SuppliersPage({ district }: { district?: District }) {
  // Largest contract total first (buildSuppliers), so the contracted ones lead.
  const all = buildSuppliers(await getSupplierRows());
  const signalOf = new Map(all.map((s) => [s.identity.key, s.signal]));
  const suppliers = district
    ? buildSuppliers(await getSupplierRows(district.code)).map((s) => ({ ...s, signal: signalOf.get(s.identity.key) ?? s.signal }))
    : all;
  const contracted = suppliers.filter((s) => s.contracts.length > 0);
  const biddersOnly = suppliers.filter((s) => s.contracts.length === 0);
  const fired = suppliers.filter((s) => s.signal.status === "FIRED").length;
  const total = contracted.reduce((sum, s) => sum + s.contractAmountMnt, 0n);
  const largest = contracted[0]?.contractAmountMnt ?? 0n;
  const contractCount = contracted.reduce((sum, s) => sum + s.contracts.length, 0);

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <p className="m-0 text-caption tracking-wider text-link uppercase">{scopeLabel(district)}</p>
        <h1 className="m-0 text-h1">Нийлүүлэгчид</h1>
        <p className="m-0 max-w-[65ch]">
          {district ? `${district.name} дүүргийн төслүүдийн` : "Tenderly-д бүртгэгдсэн"} гэрээ, үнийн саналд нэр нь гарсан компаниуд. Компани бүрийн хуудсанд авсан гэрээ, оролцсон
          тендерийг эх сурвалжтай нь харуулна.
        </p>
        <p className="m-0 text-small text-fg-muted">
          {suppliers.length} нийлүүлэгч · {contracted.length} нь гэрээтэй · «Анхаарал шаардсан» дохиотой: {fired}. {DISCLAIMER}
        </p>
      </div>

      <section aria-labelledby="contracted" className="grid gap-4">
        <div className="grid gap-1">
          <h2 id="contracted" className="m-0 text-h2">
            Гэрээтэй нийлүүлэгчид
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Бүртгэгдсэн гэрээний нийт дүнгээр эрэмбэлсэн. Хувь нь бүртгэгдсэн {contractCount} гэрээний нийт дүнд эзлэх
            хэсэг; бүх гэрээ бүртгэгдээгүй тул зах зээлийн хувь биш.
          </p>
        </div>
        {contracted.length > 0 ? (
          <>
            <dl className="m-0 grid">
              <dt className="text-small text-fg-muted">Бүртгэгдсэн гэрээний нийт дүн</dt>
              <dd className="m-0">
                <Amount value={total} size="lg" />
              </dd>
            </dl>
            <ol className={LIST}>
              {contracted.map((s, i) => (
                <li key={s.identity.key} className={`${ROW} grid-cols-[1.75rem_minmax(0,1fr)]`}>
                  <span className="pt-0.5 text-small font-semibold text-fg-muted tabular-nums">{i + 1}</span>
                  <div className="grid gap-2">
                    <div className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                      <SupplierName supplier={s} />
                      <p className="m-0 flex items-baseline gap-3 sm:justify-end">
                        <Amount value={s.contractAmountMnt} compact />
                        <span className="w-14 text-right text-small text-fg-muted tabular-nums">
                          {formatPercent(shareOf(s.contractAmountMnt, total))}
                        </span>
                      </p>
                    </div>
                    <span aria-hidden="true" className="block h-2 overflow-hidden rounded-[2px] bg-surface-muted">
                      <span
                        className="td-grow block h-full rounded-[2px] bg-brand"
                        style={{ width: `${shareOf(s.contractAmountMnt, largest)}%`, "--i": Math.min(i, 8) } as CSSProperties}
                      />
                    </span>
                    <SupplierMeta supplier={s} />
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="m-0 rounded-xl border border-line bg-surface shadow-card p-4 text-fg-muted sm:p-6">Гэрээ бүртгэгдээгүй.</p>
        )}
      </section>

      {biddersOnly.length > 0 ? (
        <section aria-labelledby="bidders" className="grid gap-4">
          <div className="grid gap-1">
            <h2 id="bidders" className="m-0 text-h2">
              Зөвхөн үнийн санал өгсөн
            </h2>
            <p className="m-0 max-w-[65ch] text-small text-fg-muted">
              Үнийн саналд нэр нь гарсан боловч гэрээ нь бүртгэгдээгүй {biddersOnly.length} компани. Гэрээ аваагүй гэсэн үг
              биш, гэрээ нь бүртгэгдээгүй байна.
            </p>
          </div>
          <ul className={LIST}>
            {biddersOnly.map((s) => (
              <li key={s.identity.key} className={`${ROW} gap-y-1`}>
                <SupplierName supplier={s} />
                <SupplierMeta supplier={s} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function SupplierName({ supplier: s }: { supplier: Supplier }) {
  return (
    <h3 className="m-0 text-body font-semibold">
      <NextLink href={`/niiluulegch/${s.identity.slug}`} className={ROW_LINK}>
        {s.name}
      </NextLink>
    </h3>
  );
}

function SupplierMeta({ supplier: s }: { supplier: Supplier }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="m-0 text-small text-fg-muted">
        {s.identity.register ? `РД ${s.identity.register}` : NO_REGISTER_SHORT} · Гэрээ: {s.contracts.length} · Гэрээтэй
        төсөл: {s.projectCount} · Үнийн санал: {s.bids.length}
      </p>
      {s.signal.status === "FIRED" ? (
        <BadgeList>{[<Badge key="category" state={s.signal.category} />]}</BadgeList>
      ) : null}
    </div>
  );
}
