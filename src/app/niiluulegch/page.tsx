import type { Metadata } from "next";
import NextLink from "next/link";
import { Amount } from "@/components/amount";
import { Badge, BadgeList } from "@/components/badge";
import { CARD } from "@/components/card";
import { getSupplierRows } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { cx } from "@/lib/cx";
import { DISCLAIMER, NO_REGISTER_SHORT } from "@/lib/labels";

export const metadata: Metadata = { title: "Нийлүүлэгчид" };

export default async function SuppliersPage() {
  const suppliers = buildSuppliers(await getSupplierRows());
  const withContract = suppliers.filter((s) => s.contracts.length > 0).length;
  const fired = suppliers.filter((s) => s.signal.status === "FIRED").length;

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <h1 className="m-0 text-h1">Нийлүүлэгчид</h1>
        <p className="m-0 max-w-[65ch]">
          Tenderly-д бүртгэгдсэн гэрээ, үнийн саналд нэр нь гарсан компаниуд. Компани бүрийн хуудсанд авсан гэрээ, оролцсон
          тендерийг эх сурвалжтай нь харуулна.
        </p>
        <p className="m-0 text-small text-fg-muted">
          {suppliers.length} нийлүүлэгч · {withContract} нь гэрээтэй · «Анхаарал шаардсан» дохиотой: {fired}. {DISCLAIMER}
        </p>
      </div>

      <ul className="m-0 grid list-none gap-3 p-0">
        {suppliers.map((s) => (
          <li
            key={s.identity.key}
            className={cx(CARD, "relative grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start sm:gap-x-6")}
          >
            <div className="grid gap-2">
              <h2 className="m-0 text-h4">
                <NextLink
                  href={`/niiluulegch/${s.identity.slug}`}
                  className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:decoration-link hover:decoration-2"
                >
                  {s.name}
                </NextLink>
              </h2>
              <p className="m-0 text-small text-fg-muted">
                {s.identity.register ? `РД ${s.identity.register}` : NO_REGISTER_SHORT} · Гэрээ: {s.contracts.length} ·
                Гэрээтэй төсөл: {s.projectCount} · Үнийн санал: {s.bids.length}
              </p>
              {s.signal.status === "FIRED" ? (
                <BadgeList>{[<Badge key="category" state={s.signal.category} />]}</BadgeList>
              ) : null}
            </div>
            <div className="grid text-left sm:text-right">
              <span className="text-[12px] leading-4 text-fg-muted">Гэрээний нийт дүн</span>
              {s.contracts.length > 0 ? (
                <Amount value={s.contractAmountMnt} compact />
              ) : (
                <span className="text-small text-fg-muted">Гэрээ бүртгэгдээгүй</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
