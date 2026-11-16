/**
 * Money paid against the year's budget, with the report date: two compared
 * bars (budget outlined, paid solid), never a percentage or a progress bar.
 * The layout follows its own width (container query), since it also sits in
 * narrow columns.
 */
import { formatDate } from "@/lib/format";
import { STEP_LABELS } from "@/lib/labels";
import { Amount } from "./amount";

const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 @min-[520px]:grid-cols-[130px_minmax(0,1fr)_auto] @min-[520px]:items-center";
const LABEL = "text-small text-fg-muted @min-[520px]:col-start-1 @min-[520px]:row-start-1";
const BAR =
  "col-span-full box-border h-3 overflow-hidden rounded-[2px] border border-line-strong bg-surface-muted @min-[520px]:col-span-1 @min-[520px]:col-start-2 @min-[520px]:row-start-1";
const AMOUNT = "@min-[520px]:col-start-3 @min-[520px]:row-start-1 @min-[520px]:min-w-[140px] @min-[520px]:text-right";

export function FinancingBar({ id, yearBudget, paid, reportDate }: {
  id: string;
  /** The year's budget as the report states it; null when it cannot be read. */
  yearBudget: bigint | null;
  /** Paid since the start of the year; null when unknown. */
  paid: bigint | null;
  reportDate: Date;
}) {
  const width =
    yearBudget !== null && paid !== null && yearBudget > 0n
      ? Math.min(100, (Number(paid) / Number(yearBudget)) * 100)
      : 0;
  const date = formatDate(reportDate);
  return (
    <section aria-labelledby={id} className="@container grid gap-3">
      <h4 id={id} className="m-0 text-h4">
        {STEP_LABELS.funding}
      </h4>
      <ul className="m-0 grid list-none gap-3 p-0">
        <li className={ROW}>
          <span className={LABEL}>Жилийн төсөв</span>
          <span className={AMOUNT}>
            <Amount value={yearBudget} />
          </span>
          <span aria-hidden="true" className={BAR} style={yearBudget === null ? { borderStyle: "dashed" } : undefined} />
        </li>
        <li className={ROW}>
          <span className={LABEL}>Төлсөн</span>
          <span className={AMOUNT}>
            <Amount value={paid} />
          </span>
          <span aria-hidden="true" className={BAR} style={paid === null ? { borderStyle: "dashed" } : undefined}>
            {paid !== null ? <span className="block h-full bg-brand" style={{ width: `${width}%` }} /> : null}
          </span>
        </li>
      </ul>
      <p className="m-0 text-[13px] leading-[18px] text-fg-muted">
        {paid === null ? "Төлсөн дүн тодорхойгүй. " : null}Тайлангийн огноо: {date}. Мөнгөн гүйлгээг харуулна, ажлын
        явцыг биш.
      </p>
    </section>
  );
}
