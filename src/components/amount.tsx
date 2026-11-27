/**
 * A sum in tögrög: full ("1,060,199,714 ₮"), compact in list rows and summary tiles only
 * ("1.06 тэрбум ₮", with the full amount in title and screen-reader text), or
 * unknown ("дүн тодорхойгүй", never 0 ₮ or a dash). Tabular numerals; never wraps.
 */
import { cx } from "@/lib/cx";
import { formatMnt, formatMntCompact } from "@/lib/format";
import { UNKNOWN_AMOUNT } from "@/lib/labels";

const SIZE = { xl: "text-amount-lg sm:text-amount-xl", lg: "text-amount-lg", md: "text-amount", sm: "text-amount-sm" } as const;

export function Amount({ value, size = "md", compact = false, className }: {
  value: bigint | null;
  size?: keyof typeof SIZE;
  compact?: boolean;
  className?: string;
}) {
  const base = cx("whitespace-nowrap tabular-nums", SIZE[size], className);
  if (value === null) return <span className={cx(base, "font-medium text-fg-muted")}>{UNKNOWN_AMOUNT}</span>;
  const full = formatMnt(value);
  if (!compact) return <span className={base}>{full}</span>;
  return (
    <>
      <span className={base} title={full}>
        {formatMntCompact(value)}
      </span>
      <span className="sr-only"> ({full})</span>
    </>
  );
}

/** A count shown in a facts list, set like an amount. */
export function Count({ value }: { value: number }) {
  return <span className="whitespace-nowrap tabular-nums font-semibold">{value}</span>;
}
