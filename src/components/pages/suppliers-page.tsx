import { Building2, Trophy, Users } from "lucide-react";
import { Amount } from "@/components/amount";
import { BidNetwork } from "@/components/bid-network";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { type SupplierItem, SupplierBrowser } from "@/components/supplier-browser";
import { getBidNetwork } from "@/lib/data/network";
import { getSupplierRows, scopeOf } from "@/lib/data/queries";
import { type Supplier, buildSuppliers } from "@/lib/data/suppliers";
import { type District, scopeLabel, unitGenitive } from "@/lib/districts";
import { DISCLAIMER, NETWORK_ORGANIZER_NOTE } from "@/lib/labels";

/** Tenths of a percent of `whole`, from whole tögrög. */
function shareOf(part: bigint, whole: bigint): number {
  return whole === 0n ? 0 : Number((part * 1000n) / whole) / 10;
}

/**
 * The suppliers of one district, or of the whole city. Amounts, counts and
 * shares are those of the scope. The signal is always the country-wide one, so
 * a supplier carries the same signal here as on its own page.
 */
export async function SuppliersPage({ district }: { district?: District }) {
  // Largest contract total first (buildSuppliers), so the contracted ones lead.
  const scope = scopeOf(district);
  const signalOf = new Map(buildSuppliers(await getSupplierRows("all")).map((s) => [s.identity.key, s.signal]));
  const suppliers = buildSuppliers(await getSupplierRows(scope)).map((s) => ({ ...s, signal: signalOf.get(s.identity.key) ?? s.signal }));
  const network = await getBidNetwork(scope);
  const contracted = suppliers.filter((s) => s.contracts.length > 0);
  const biddersOnly = suppliers.filter((s) => s.contracts.length === 0);
  const fired = suppliers.filter((s) => s.signal.status === "FIRED").length;
  const total = contracted.reduce((sum, s) => sum + s.contractAmountMnt, 0n);
  const largest = contracted[0]?.contractAmountMnt ?? 0n;
  const contractCount = contracted.reduce((sum, s) => sum + s.contracts.length, 0);

  const item = (s: Supplier): SupplierItem => ({
    key: s.identity.key,
    slug: s.identity.slug,
    name: s.name,
    register: s.identity.register,
    registerByName: s.registerByName,
    contractCount: s.contracts.length,
    projectCount: s.projectCount,
    bidCount: s.bids.length,
    amountMnt: s.contractAmountMnt.toString(),
    share: shareOf(s.contractAmountMnt, total),
    barShare: shareOf(s.contractAmountMnt, largest),
    fired: s.signal.status === "FIRED" ? s.signal.category : null,
  });

  return (
    <div className="grid gap-6">
      <PageHead scope={scopeLabel(district)} title="Нийлүүлэгчид">
        <p className="m-0 max-w-prose">
          {district ? `${unitGenitive(district)} төслүүдийн` : "Tenderly-д бүртгэгдсэн"} гэрээ, үнийн саналд нэр нь гарсан компаниуд. Компани бүрийн хуудсанд авсан гэрээ, оролцсон
          тендерийг эх сурвалжтай нь харуулна.
        </p>
        <p className="m-0 text-small text-fg-muted">
          {suppliers.length} нийлүүлэгч · {contracted.length} нь гэрээтэй · «Анхаарал шаардсан» дохиотой: {fired}. {DISCLAIMER}
        </p>
      </PageHead>

      <StatTiles>
        <StatTile icon={Trophy} label="Гэрээтэй нийлүүлэгч" value={contracted.length} />
        <StatTile
          icon={Building2}
          label="Бүртгэгдсэн гэрээний нийт дүн"
          value={contracted.length > 0 ? <Amount value={total} size="lg" compact /> : <span className="text-small font-normal text-fg-muted">Гэрээ бүртгэгдээгүй</span>}
          note={`${contractCount} гэрээ`}
        />
        <StatTile icon={Users} label="Зөвхөн үнийн санал өгсөн" value={biddersOnly.length} />
      </StatTiles>

      {network.links.length > 0 ? (
        <BidNetwork network={network} heading="Оролцооны сүлжээ">
          <p className="m-0">
            Дугуй нь компани, дөрвөлжин нь төсөл эсвэл тендер. Шугам нь компани тухайн тендерт оролцсон, эсвэл гэрээ байгуулсныг заана. Дугуйн хэмжээ нь
            Tenderly-д бүртгэгдсэн гэрээний дүн. Холбоос нь зөрчил гэсэн үг биш.
          </p>
          <p className="m-0">{NETWORK_ORGANIZER_NOTE}</p>
        </BidNetwork>
      ) : null}

      <SupplierBrowser contracted={contracted.map(item)} biddersOnly={biddersOnly.map(item)} />
    </div>
  );
}
