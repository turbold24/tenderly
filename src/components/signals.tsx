/** A project's signals, grouped by category (Анхаарах, Мэдээлэл дутуу), fired ones first. */
import type { SourceDocumentData } from "@/lib/data/queries";
import { DISCLAIMER } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { type Signal, SignalCard, type SignalContext } from "./signal-card";

const STATUS_ORDER = { FIRED: 0, NOT_FIRED: 1, NOT_COMPUTABLE: 2 } as const;

export function Signals({ signals, sources, context }: {
  signals: Signal[];
  sources: Map<string, SourceDocumentData>;
  context?: SignalContext;
}) {
  return (
    <section aria-labelledby="signals" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="signals" className="m-0 text-h2">
          Дохио
        </h2>
        <p className="m-0 text-small text-fg-muted">{DISCLAIMER}</p>
      </div>
      {SIGNAL_CATEGORIES.map((category) => {
        const group = signals
          .filter((s) => s.category === category)
          .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        if (group.length === 0) return null;
        return (
          <div key={category} className="grid gap-3">
            <h3 className="m-0 text-h4">{STATES[category].label}</h3>
            {group.map((s) => (
              <SignalCard key={s.id} signal={s} sources={sources} context={context} />
            ))}
          </div>
        );
      })}
    </section>
  );
}
