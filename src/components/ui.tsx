/** Small presentational pieces shared by the pages. Server components. */
import type { ReactNode } from "react";
import type { SignalStatus, VerificationStatus } from "@/generated/prisma/enums";
import type { SourceDocumentData } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { SIGNAL_STATUS, VERIFICATION } from "@/lib/labels";
import { MISSING, STEP_STATE_LABEL, type StepState } from "@/lib/steps";

const STATE_STYLE: Record<StepState, string> = {
  verified: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  unverified: "bg-amber-50 text-amber-900 ring-amber-300",
  missing: "bg-stone-100 text-stone-700 ring-stone-300",
};

export function StateBadge({ state }: { state: StepState }) {
  return <Pill className={STATE_STYLE[state]}>{STEP_STATE_LABEL[state]}</Pill>;
}

/** Marks a single row; VERIFIED rows get a quiet badge, UNVERIFIED ones a clear one. */
export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const style = status === "VERIFIED" ? STATE_STYLE.verified : STATE_STYLE.unverified;
  return <Pill className={style}>{VERIFICATION[status]}</Pill>;
}

const SIGNAL_STYLE: Record<SignalStatus, string> = {
  FIRED: "bg-amber-100 text-amber-950 ring-amber-300",
  NOT_FIRED: "bg-stone-100 text-stone-700 ring-stone-300",
  NOT_COMPUTABLE: "bg-white text-stone-600 ring-stone-300",
};

export function SignalStatusBadge({ status }: { status: SignalStatus }) {
  return <Pill className={SIGNAL_STYLE[status]}>{SIGNAL_STATUS[status]}</Pill>;
}

export function Pill({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>
      {children}
    </span>
  );
}

/** A fact the data does not have. Shown in place of the value, never as zero. */
export function Missing() {
  return <span className="text-stone-500 italic">{MISSING}</span>;
}

/** For facts a reader expects to see: the value, or "мэдээлэл алга". */
export function orMissing(value: ReactNode): ReactNode {
  return value === null || value === undefined || value === "" ? <Missing /> : value;
}

/** Label/value rows; rows whose value is null or empty are left out (wrap a value in orMissing to keep it). */
export function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
      {shown.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-stone-500">{label}</dt>
          <dd className="mb-1 break-words text-stone-900 sm:mb-0">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Where a fact comes from: document link, page, publisher, retrieval date, archived copy. */
export function SourceLine({ document, page, label = "Эх сурвалж" }: {
  document: SourceDocumentData;
  page?: string | null;
  label?: string;
}) {
  return (
    <p className="text-xs leading-relaxed text-stone-600">
      {label}:{" "}
      <a href={document.url} className="text-sky-800 underline" rel="noopener noreferrer" target="_blank">
        {document.title}
      </a>
      {page ? <> · хуудас/мөр: {page}</> : null}
      {" · "}
      {document.publisher}
      {" · "}татсан огноо: {formatDate(document.retrievedAt)}
      {document.archiveUrl ? (
        <>
          {" · "}
          <a href={document.archiveUrl} className="text-sky-800 underline" rel="noopener noreferrer" target="_blank">
            Архивын хуулбар
          </a>
        </>
      ) : null}
    </p>
  );
}

export function Card({ children, highlight = false }: { children: ReactNode; highlight?: boolean }) {
  return (
    <div className={`space-y-2 rounded-lg border bg-white p-3 ${highlight ? "border-stone-400" : "border-stone-200"}`}>
      {children}
    </div>
  );
}
