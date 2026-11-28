/**
 * A khoroo's money on the khoroo map page: the total cost of the projects that name the khoroo, one line per budget
 * level (levels are never added together). Drawn in the picker's panel and in each khoroo's card further down.
 */
import { Amount } from "@/components/amount";
import { AMOUNT_SCOPE } from "@/lib/labels";

export type KhorooMoney = {
  /** The budget level's name ("Дүүргийн төсөв"). */
  label: string;
  /** The sum of the resolved budgets at this level, as text: a bigint does not cross to the client. */
  amountMnt: string;
  /** Projects in the sum. */
  projectCount: number;
  /** Projects left out because their budget at this level is unresolved. */
  unresolvedCount: number;
};

export function KhorooMoneyList({ money }: { money: KhorooMoney[] }) {
  if (money.length === 0) return <p className="m-0 text-small text-fg-muted">{AMOUNT_SCOPE.TOTAL_COST} бүртгэгдээгүй.</p>;
  return (
    <dl className="m-0 grid gap-1 rounded-lg bg-surface-muted px-3 py-2">
      {money.map((m) => (
        <div key={m.label} className="flex flex-wrap items-baseline justify-between gap-x-3">
          <dt className="text-small text-fg-muted">
            {AMOUNT_SCOPE.TOTAL_COST}, {m.label.toLowerCase()}
            {m.unresolvedCount > 0 ? ` (${m.unresolvedCount} төслийн дүн тодорхойгүй)` : null}
          </dt>
          <dd className="m-0 font-semibold">
            <Amount value={m.projectCount > 0 ? BigInt(m.amountMnt) : null} size="sm" compact />
          </dd>
        </div>
      ))}
    </dl>
  );
}
