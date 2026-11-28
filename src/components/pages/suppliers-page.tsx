import NextLink from "next/link";
import type { ReactNode } from "react";
import { BidNetwork } from "@/components/bid-network";
import { type SupplierItem, SupplierBrowser } from "@/components/supplier-browser";
import { getBidNetwork } from "@/lib/data/network";
import { getSupplierRows, scopeOf } from "@/lib/data/queries";
import { type Supplier, buildSuppliers } from "@/lib/data/suppliers";
import { type District, scopeLabel, unitGenitive, unitPath } from "@/lib/districts";
import { formatMnt, formatMntCompactParts } from "@/lib/format";
import { NETWORK_ORGANIZER_NOTE } from "@/lib/labels";
import { CITY_PATH } from "@/lib/provinces";
import { SIGNAL_CONFIG } from "@/lib/signals/config";
import { RULE_TITLES } from "@/lib/signals/messages";

/** Tenths of a percent of `whole`, from whole tögrög. */
function shareOf(part: bigint, whole: bigint): number {
  return whole === 0n ? 0 : Number((part * 1000n) / whole) / 10;
}

/**
 * The suppliers of one district or aimag, or of the whole city: a head with
 * the totals and the signal count, then the list (see SupplierBrowser).
 * Amounts, counts and shares are those of the scope. The signal is always the
 * country-wide one, so a supplier carries the same signal here as on its own page.
 */
export async function SuppliersPage({ district }: { district?: District }) {
  // Largest contract total first (buildSuppliers), so the contracted ones lead.
  const scope = scopeOf(district);
  const signalOf = new Map(buildSuppliers(await getSupplierRows("all")).map((s) => [s.identity.key, s.signal]));
  const suppliers = buildSuppliers(await getSupplierRows(scope)).map((s) => ({ ...s, signal: signalOf.get(s.identity.key) ?? s.signal }));
  const network = await getBidNetwork(scope);
  const contracted = suppliers.filter((s) => s.contracts.length > 0);
  const biddersOnly = suppliers.filter((s) => s.contracts.length === 0).sort((a, b) => a.name.localeCompare(b.name, "mn"));
  const total = contracted.reduce((sum, s) => sum + s.contractAmountMnt, 0n);
  const largest = contracted[0]?.contractAmountMnt ?? 0n;
  const contractCount = contracted.reduce((sum, s) => sum + s.contracts.length, 0);
  const totalParts = formatMntCompactParts(total);

  const item = (s: Supplier, index: number): SupplierItem => ({
    key: s.identity.key,
    slug: s.identity.slug,
    name: s.name,
    register: s.identity.register,
    registerByName: s.registerByName,
    rank: index + 1,
    contractCount: s.contracts.length,
    projectCount: s.projectCount,
    bidCount: s.bids.length,
    amountMnt: s.contractAmountMnt.toString(),
    share: shareOf(s.contractAmountMnt, total),
    barShare: shareOf(s.contractAmountMnt, largest),
    signal: s.signal.status,
  });

  const head = (
    <>
      <div className="grid gap-4">
        <nav aria-label="Байршил" className="flex flex-wrap items-center gap-2 text-small text-fg-muted">
          <NextLink href={district ? unitPath(district) : CITY_PATH} className="rounded-[2px] text-link underline underline-offset-[3px]">
            {scopeLabel(district)}
          </NextLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Нийлүүлэгчид</span>
        </nav>
        <h1 className="m-0 text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.1] font-bold tracking-[-0.025em]">Нийлүүлэгчид</h1>
        <p className="m-0 max-w-[580px] text-lead text-slate-800">
          {district ? `${unitGenitive(district)} төслүүдийн` : "Tenderly-д бүртгэгдсэн"} гэрээ, үнийн саналд нэр нь гарсан компаниуд. Компани бүрийн хуудсанд авсан гэрээ, оролцсон
          тендерийг эх сурвалжтай нь харуулна.
        </p>
      </div>
      <dl className="m-0 flex flex-wrap gap-x-8 gap-y-5 border-y border-line py-6">
        <Stat className="flex-[1_1_120px]" label="Гэрээтэй нийлүүлэгч" value={contracted.length} />
        <Stat
          className="flex-[1.5_1_170px]"
          label="Бүртгэгдсэн гэрээний нийт дүн"
          note={contracted.length > 0 ? `${contractCount} гэрээ` : undefined}
          value={
            contracted.length > 0 ? (
              <>
                <span title={formatMnt(total)}>{totalParts.figure}</span>
                <span className="text-[15px] leading-[22px] font-medium tracking-normal text-slate-800">{totalParts.unit}</span>
                <span className="sr-only"> ({formatMnt(total)})</span>
              </>
            ) : (
              <span className="text-small font-normal tracking-normal text-fg-muted">Гэрээ бүртгэгдээгүй</span>
            )
          }
        />
        <Stat className="flex-[1_1_120px]" label="Зөвхөн үнийн санал өгсөн" value={biddersOnly.length} />
      </dl>
    </>
  );

  return (
    <SupplierBrowser
      head={head}
      contracted={contracted.map(item)}
      biddersOnly={biddersOnly.map(item)}
      rule={{
        title: RULE_TITLES["repeat-winner"] ?? "",
        detail: `Улсын хэмжээнд тооцно: ${SIGNAL_CONFIG.repeatWinnerMinProjects}-оос доошгүй төсөлд гэрээтэй, бүртгэгдсэн гэрээний нийт дүнгийн ${SIGNAL_CONFIG.repeatWinnerSharePercent}%-иас доошгүй.`,
      }}
      networkCounts={
        network.links.length > 0 ? { companies: network.suppliers.length, projects: network.projects.length, links: network.links.length } : null
      }
      network={
        network.links.length > 0 ? (
          <BidNetwork network={network} heading="Оролцооны сүлжээ">
            <p className="m-0">
              Дугуй нь компани, дөрвөлжин нь төсөл эсвэл тендер. Шугам нь компани тухайн тендерт оролцсон, эсвэл гэрээ байгуулсныг заана. Дугуйн хэмжээ нь
              Tenderly-д бүртгэгдсэн гэрээний дүн. Холбоос нь зөрчил гэсэн үг биш.
            </p>
            <p className="m-0">{NETWORK_ORGANIZER_NOTE}</p>
          </BidNetwork>
        ) : null
      }
    />
  );
}

/** One total in the head: the figure over its label, and what it counts. */
function Stat({ label, value, note, className }: { label: string; value: ReactNode; note?: string; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col-reverse justify-end gap-1 ${className ?? ""}`}>
      <dt className="text-meta text-fg-muted tabular-nums">
        <span className="font-medium text-fg">{label}</span>
        {note ? ` · ${note}` : null}
      </dt>
      <dd className="m-0 flex items-baseline gap-1.5 text-[28px] leading-[34px] font-bold tracking-[-0.01em] whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  );
}
