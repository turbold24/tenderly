/** A project's signals, grouped as "Мэдээлэл дутуу" and "Анхаарал шаардсан". */
import type { SignalCategory } from "@/generated/prisma/enums";
import type { ProjectPageData, SourceDocumentData } from "@/lib/data/queries";
import { DISCLAIMER, SIGNAL_CATEGORY, UNVERIFIED_BASIS } from "@/lib/labels";
import { describeSignal, signalSourceIds } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { SignalStatusBadge } from "./ui";

type Signal = ProjectPageData["signals"][number];

const CATEGORIES: SignalCategory[] = ["ATTENTION", "DATA_GAP"];
const STATUS_ORDER = { FIRED: 0, NOT_FIRED: 1, NOT_COMPUTABLE: 2 } as const;

export function Signals({ signals, sources }: { signals: Signal[]; sources: Map<string, SourceDocumentData> }) {
  return (
    <section aria-labelledby="signals" className="space-y-4">
      <div>
        <h2 id="signals" className="text-lg font-semibold">Дохио</h2>
        <p className="text-sm text-stone-600">{DISCLAIMER}</p>
      </div>
      {CATEGORIES.map((category) => {
        const group = signals
          .filter((s) => s.category === category)
          .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        if (group.length === 0) return null;
        return (
          <div key={category} className="space-y-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{SIGNAL_CATEGORY[category]}</h3>
            {group.map((s) => (
              <SignalCard key={s.id} signal={s} sources={sources} />
            ))}
          </div>
        );
      })}
    </section>
  );
}

function SignalCard({ signal, sources }: { signal: Signal; sources: Map<string, SourceDocumentData> }) {
  const inputs = signal.inputs as Json;
  const text = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs });
  const sourceIds = signalSourceIds(inputs);
  const fired = signal.status === "FIRED";
  return (
    <div className={`space-y-1.5 rounded-lg border p-3 ${fired ? "border-amber-300 bg-amber-50/60" : "border-stone-200 bg-white"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className={`text-sm ${fired ? "font-semibold text-stone-900" : "text-stone-700"}`}>{text.title}</p>
        <SignalStatusBadge status={signal.status} />
      </div>
      {text.lines.length > 0 ? (
        <ul className="space-y-0.5 text-sm tabular-nums text-stone-800">
          {text.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {text.reason ? <p className="text-sm text-stone-600">{text.reason}</p> : null}
      {sourceIds.length > 0 ? (
        <p className="text-xs text-stone-600">
          Эх сурвалж: <DocumentLinks ids={sourceIds} sources={sources} />
        </p>
      ) : null}
      {signal.basedOnUnverified ? (
        <p className="text-xs text-amber-900">
          <span className="font-semibold">⚠ {UNVERIFIED_BASIS}</span>
          {signal.unverifiedSourceIds.length > 0 ? ": " : null}
          <DocumentLinks ids={signal.unverifiedSourceIds} sources={sources} />
        </p>
      ) : null}
      {fired ? <p className="text-xs text-stone-600">{DISCLAIMER}</p> : null}
    </div>
  );
}

function DocumentLinks({ ids, sources }: { ids: string[]; sources: Map<string, SourceDocumentData> }) {
  return ids.map((id, i) => {
    const doc = sources.get(id);
    return (
      <span key={id}>
        {i > 0 ? "; " : null}
        {doc ? (
          <a href={doc.url} className="underline" rel="noopener noreferrer" target="_blank">
            {doc.title}
          </a>
        ) : (
          id
        )}
      </span>
    );
  });
}
