/**
 * What is known about one step: its facts with verification and source, or
 * the reason there is nothing to show. The three empty states are never
 * merged: "Хайгаагүй" (dotted), "Хайсан, олдоогүй" (dashed), "Мэдээлэл алга"
 * (solid hairline). Each has its own small drawing (empty-art.tsx).
 */
import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";
import type { SearchStatus, VerificationStatus } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { GAPS } from "@/lib/labels";
import { STATES } from "@/lib/states";
import { NO_INFO } from "@/lib/steps";
import { Badge } from "./badge";
import { CARD } from "./card";
import { EmptyArt } from "./empty-art";
import { Link } from "./link";

export function StepCard({ number, title, anchor, state, submitHref, children }: {
  number: number;
  title: string;
  anchor: string;
  /** FOUND shows the children; anything else shows its empty state. */
  state: SearchStatus | null;
  /** The form a reader sends this step's missing document through (lib/submit.ts); shown only in the empty state. */
  submitHref?: string | null;
  children?: ReactNode;
}) {
  const headingId = `${anchor}-title`;
  return (
    <article id={anchor} aria-labelledby={headingId} className={cx(CARD, "grid scroll-mt-4 content-start gap-4")}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="grid gap-0.5">
          <p className="m-0 text-[12px] leading-4 font-semibold tracking-[0.04em] text-fg-muted">{number}-р шат</p>
          <h3 id={headingId} className="m-0 text-h3">
            {title}
          </h3>
        </div>
        {state ? <Badge state={state} /> : null}
      </div>
      {state === "FOUND" ? children : <EmptyState state={state} submitHref={submitHref ?? null} />}
    </article>
  );
}

const EMPTY = {
  NOT_SEARCHED: {
    text: "Энэ шатны баримтыг хараахан хайгаагүй. Баримт байхгүй гэсэн үг биш.",
    box: "border-dotted border-line-strong",
    icon: "text-fg-muted",
  },
  SEARCHED_NOT_FOUND: {
    // The design adds "Хайсан газар: …"; the data does not record where the search was made.
    text: "Нээлттэй эх сурвалжаас хайсан боловч энэ шатны баримт олдоогүй.",
    box: "border-dashed border-searched-not-found-border",
    icon: "text-searched-not-found-text",
  },
  none: {
    text: "Энэ шатанд бүртгэсэн мэдээлэл алга. Хайсан эсэх нь тэмдэглэгдээгүй.",
    box: "border-solid border-line",
    icon: "text-fg-muted",
  },
} as const;

function EmptyState({ state, submitHref }: { state: SearchStatus | null; submitHref: string | null }) {
  const key = state === "NOT_SEARCHED" || state === "SEARCHED_NOT_FOUND" ? state : "none";
  const { Icon, label } = key === "none" ? { Icon: CircleQuestionMark, label: NO_INFO.label } : STATES[key];
  const { text, box, icon } = EMPTY[key];
  return (
    // The drawing sits under the text on phones and to its right from 640px.
    <div className={cx("grid grid-cols-[20px_minmax(0,1fr)] gap-3 rounded-md border bg-surface-muted p-4 sm:grid-cols-[20px_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4", box)}>
      <Icon aria-hidden="true" size={20} className={cx("mt-px sm:self-start", icon)} />
      <div>
        <p className="m-0 text-[15px] leading-[22px] font-semibold">{label}</p>
        <p className="mt-0.5 mb-0 text-small text-fg-muted">{text}</p>
        {submitHref ? (
          <p className="mt-1 mb-0 text-small">
            <Link href={submitHref} external block>
              {GAPS.submit}
            </Link>
          </p>
        ) : null}
      </div>
      <EmptyArt kind={key} className="col-start-2 sm:col-start-3" />
    </div>
  );
}

/** Label/value rows. Each row is a div holding one dt and one dd. */
export function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="m-0">
      {shown.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-line py-2.5 first:border-t-0 first:pt-0"
        >
          <dt className="text-small text-fg-muted">{label}</dt>
          <dd className="m-0 text-right text-body font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The foot of a facts block: its verification badge beside its source. */
export function FactsFoot({ status, children }: { status: VerificationStatus; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-3">
      <Badge state={status} />
      <div className="text-small">{children}</div>
    </div>
  );
}

/** A sub-heading inside a step card (a budget scope, a tender code, a supplier). */
export function BlockTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h4 className="m-0 text-h4 break-words">{children}</h4>
      {aside}
    </div>
  );
}
