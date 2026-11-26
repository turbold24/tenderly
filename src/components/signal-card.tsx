/**
 * One signal: category (when fired) and status, the observation, what it
 * rests on, and its sources. A reason to look, never a finding. A
 * NOT_COMPUTABLE card has a dashed border: information is missing.
 */
import { CircleDashed } from "lucide-react";
import type { ProjectPageData, SourceDocumentData } from "@/lib/data/queries";
import { cx } from "@/lib/cx";
import { UNVERIFIED_BASIS } from "@/lib/labels";
import { describeSignal, signalSourceIds } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { Badge, BadgeList } from "./badge";
import { Link } from "./link";
import { CARD } from "./card";

/** A stored project signal, or one computed for a page (the supplier's repeat-winner). */
export type Signal = Pick<
  ProjectPageData["signals"][number],
  "ruleId" | "status" | "category" | "basedOnUnverified" | "unverifiedSourceIds"
> & { id: number | string; inputs: unknown };
type Sources = Map<string, SourceDocumentData>;

export function SignalCard({ signal, sources }: { signal: Signal; sources: Sources }) {
  const inputs = signal.inputs as Json;
  const text = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs });
  const sourceIds = signalSourceIds(inputs);
  const badges = signal.status === "FIRED" ? [signal.category, signal.status] : [signal.status];
  return (
    <article
      className={cx(CARD, "grid gap-3", signal.status === "NOT_COMPUTABLE" && "border-dashed border-not-computable-border")}
    >
      <BadgeList>{badges.map((state) => <Badge key={state} state={state} />)}</BadgeList>
      <p className="m-0 text-body font-semibold">{text.title}</p>
      {text.lines.length > 0 ? (
        <ul className="m-0 grid list-none gap-0.5 p-0 text-small text-fg-muted tabular-nums">
          {text.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {text.reason ? <p className="m-0 text-small text-fg-muted">{text.reason}</p> : null}
      {signal.basedOnUnverified ? (
        <p className="m-0 flex items-start gap-2 rounded-sm border border-dashed border-line-strong bg-surface-muted px-2.5 py-2 text-[13px] leading-[18px] font-medium text-fg-muted">
          <CircleDashed aria-hidden="true" size={14} className="mt-0.5 flex-none" />
          <span>
            {UNVERIFIED_BASIS}
            {signal.unverifiedSourceIds.length > 0 ? ": " : null}
            <DocumentLinks ids={signal.unverifiedSourceIds} sources={sources} />
          </span>
        </p>
      ) : null}
      {sourceIds.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 text-small">
          <li>
            Эх сурвалж: <DocumentLinks ids={sourceIds} sources={sources} />
          </li>
        </ul>
      ) : null}
    </article>
  );
}

function DocumentLinks({ ids, sources }: { ids: string[]; sources: Sources }) {
  return ids.map((id, i) => {
    const doc = sources.get(id);
    return (
      <span key={id}>
        {i > 0 ? "; " : null}
        {doc ? (
          <Link href={doc.url} external>
            {doc.title}
          </Link>
        ) : (
          id
        )}
      </span>
    );
  });
}
