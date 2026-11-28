/**
 * A supplier's signals as the panel that leads its page: a head that takes the
 * colour of what fired, the three counts (fired, not fired, could not be
 * computed), then each signal with the figures it compared. Nothing is folded:
 * a supplier has few signals, and the reader should see what was checked even
 * when nothing fired.
 */
import { ArrowRight, CircleDashed } from "lucide-react";
import NextLink from "next/link";
import type { SourceDocumentData } from "@/lib/data/queries";
import { cx } from "@/lib/cx";
import { formatMntText, formatPercent } from "@/lib/format";
import { DISCLAIMER, UNVERIFIED_BASIS } from "@/lib/labels";
import { buildInquiry } from "@/lib/signals/inquiry";
import { describeSignal, signalSourceIds } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { STATES } from "@/lib/states";
import { Badge, BadgeList } from "./badge";
import { DocumentLinks } from "./document-links";
import { InquiryBox } from "./inquiry-box";
import type { Signal, SignalContext } from "./signal-card";

const NOT_FIRED_NOTE = "Илрээгүй гэдэг нь зөрчилгүй гэсэн баталгаа биш.";

const TONE = {
  attention: {
    box: "border-honey-600",
    head: "bg-honey-100 text-honey-900",
    mark: "bg-honey-800 text-honey-50",
    sub: "text-honey-800",
    how: "text-honey-900",
    Icon: STATES.ATTENTION.Icon,
  },
  quiet: {
    box: "border-fg",
    head: "bg-ink text-on-ink",
    mark: "bg-ink-line text-on-ink",
    sub: "text-on-ink-muted",
    how: "text-brand-on-ink",
    Icon: STATES.NOT_FIRED.Icon,
  },
} as const;

const COUNT_NUMBER = "text-[clamp(2.25rem,3.6vw,3rem)] leading-none font-bold tracking-[-0.03em] tabular-nums";

export function SupplierSignals({ signals, sources, context }: {
  signals: Signal[];
  sources: Map<string, SourceDocumentData>;
  context: SignalContext;
}) {
  const count = (status: Signal["status"]) => signals.filter((s) => s.status === status).length;
  const fired = count("FIRED");
  const notFired = count("NOT_FIRED");
  const notComputable = count("NOT_COMPUTABLE");
  const tone = TONE[fired > 0 ? "attention" : "quiet"];
  const counts = [
    { status: "FIRED", n: fired, cell: fired > 0 ? "bg-attention-bg text-attention-text" : "", number: fired > 0 ? "" : "text-fg-muted" },
    { status: "NOT_FIRED", n: notFired, cell: "border-l border-line", number: notFired > 0 ? "" : "text-fg-muted" },
    { status: "NOT_COMPUTABLE", n: notComputable, cell: "border-l border-dashed border-not-computable-border bg-not-computable-bg text-not-computable-text", number: "" },
  ] as const;

  return (
    <section aria-labelledby="signals" className={cx("box-border overflow-hidden rounded-xl border-2 bg-surface shadow-float", tone.box)}>
      <div className={cx("flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 sm:px-7 sm:py-5", tone.head)}>
        <div className="flex items-center gap-3">
          <span className={cx("grid size-10 flex-none place-items-center rounded-full", tone.mark)}>
            <tone.Icon aria-hidden="true" size={20} />
          </span>
          <div className="grid">
            <h2 id="signals" className="m-0 scroll-mt-4 text-h2">
              Дохио{fired > 0 ? ` · ${fired} илэрсэн` : null}
            </h2>
            <p className={cx("m-0 text-small", tone.sub)}>
              {signals.length} дохио шалгасан{fired > 0 ? null : " · илэрсэн нь алга"}
            </p>
          </div>
        </div>
        <NextLink
          href="/argachlal"
          className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-[2px] text-small font-semibold underline-offset-[3px] hover:underline", tone.how)}
        >
          Хэрхэн тооцдог вэ
          <ArrowRight aria-hidden="true" size={16} />
        </NextLink>
      </div>

      <ul className="m-0 grid list-none grid-cols-3 border-b border-line p-0">
        {counts.map(({ status, n, cell, number }) => {
          const { Icon, label } = STATES[status];
          return (
            <li key={status} className={cx("grid content-start gap-1 px-3 py-4 sm:px-6 sm:py-5", cell)}>
              <span className={cx(COUNT_NUMBER, number)}>{n}</span>
              <span className="inline-flex items-start gap-1.5 text-meta font-semibold sm:text-small sm:font-semibold">
                <Icon aria-hidden="true" size={14} className="mt-0.5 flex-none" />
                {label}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="grid gap-5 px-4 py-5 sm:px-7 sm:py-6">
        {signals.map((signal) => (
          <SignalBody key={signal.id} signal={signal} sources={sources} context={context} />
        ))}
        <p className="m-0 border-t border-line pt-4 text-small text-fg">
          {DISCLAIMER}
          {fired === 0 ? ` ${NOT_FIRED_NOTE}` : null}
        </p>
      </div>
    </section>
  );
}

function SignalBody({ signal, sources, context }: { signal: Signal; sources: Map<string, SourceDocumentData>; context: SignalContext }) {
  const inputs = signal.inputs as Json;
  const text = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs });
  const sourceIds = signalSourceIds(inputs);
  // A document already linked in the unverified note is not listed again.
  const noted = new Set(signal.basedOnUnverified ? signal.unverifiedSourceIds : []);
  const listedSourceIds = sourceIds.filter((id) => !noted.has(id));
  const isFired = signal.status === "FIRED";
  const figures = signal.status === "NOT_COMPUTABLE" ? null : repeatWinnerFigures(signal);
  // The figures say what the first lines say; what is left is the denominator and the notes on identity.
  const lines = figures ? [...(figures.ratio ? [figures.ratio] : []), ...text.lines.slice(figures.covered)] : text.lines;
  const inquiry = isFired
    ? buildInquiry({
        subject: context.subject,
        ruleId: signal.ruleId,
        title: text.title,
        lines: text.lines,
        sources: sourceIds.flatMap((id) => {
          const doc = sources.get(id);
          return doc ? [{ title: doc.title, url: doc.url }] : [];
        }),
        asOf: context.asOf,
      })
    : null;

  return (
    <article className="grid gap-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        {isFired ? (
          <BadgeList>{[<Badge key="category" state={signal.category} />, <Badge key="status" state={signal.status} />]}</BadgeList>
        ) : (
          <>
            <Badge state={signal.status} />
            <span className="text-meta text-fg-muted">Ангилал: {STATES[signal.category].label}</span>
          </>
        )}
      </div>
      <p className="m-0 text-h3">{text.title}</p>
      {figures ? (
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3">
          {figures.tiles.map((tile) => (
            <div key={tile.label} className={cx("grid gap-0.5 rounded-lg px-4 py-3.5", isFired ? "bg-attention-bg" : "bg-not-fired-bg")}>
              <dt className={cx("text-meta", isFired ? "text-attention-text" : "text-fg-muted")}>{tile.label}</dt>
              <dd className={cx("m-0 text-h3 tabular-nums", isFired && "text-honey-900")}>
                {tile.value} <span className={cx("font-normal", !isFired && "text-fg-muted")}>{tile.against}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {lines.length > 0 ? (
        <ul className="m-0 grid list-none gap-0.5 p-0 text-small text-fg-muted tabular-nums">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {text.reason ? <p className="m-0 text-small text-fg-muted">{text.reason}</p> : null}
      {signal.basedOnUnverified ? (
        <p className="m-0 flex items-start gap-2 rounded-md border border-dashed border-line-strong bg-not-fired-bg px-3 py-2.5 text-meta font-medium text-fg-muted">
          <CircleDashed aria-hidden="true" size={14} className="mt-0.5 flex-none" />
          <span>
            {UNVERIFIED_BASIS}
            {signal.unverifiedSourceIds.length > 0 ? ": " : null}
            <DocumentLinks ids={signal.unverifiedSourceIds} sources={sources} />
          </span>
        </p>
      ) : null}
      {listedSourceIds.length > 0 ? (
        <p className="m-0 text-small text-fg-muted">
          Эх сурвалж: <DocumentLinks ids={listedSourceIds} sources={sources} />
        </p>
      ) : null}
      {inquiry ? <InquiryBox text={inquiry} /> : null}
    </article>
  );
}

/**
 * The two comparisons of the repeat-winner rule as figures: the supplier's
 * projects against the minimum, and its share against the threshold. `covered`
 * is how many of the rule's text lines these replace; `ratio` is the amounts
 * the share was computed from. Null for any other rule.
 */
function repeatWinnerFigures(signal: Signal) {
  if (signal.ruleId !== "repeat-winner" || typeof signal.inputs !== "object" || signal.inputs === null) return null;
  const inputs = signal.inputs as Record<string, unknown>;
  const number = (key: string) => (typeof inputs[key] === "number" ? (inputs[key] as number) : null);
  const text = (key: string) => (typeof inputs[key] === "string" ? (inputs[key] as string) : null);
  const projects = number("projectCount");
  const minProjects = number("minProjects");
  if (projects === null || minProjects === null) return null;
  const tiles = [{ label: "Гэрээтэй төсөл", value: String(projects), against: `${projects >= minProjects ? "≥" : "<"} ${minProjects}` }];
  const share = number("sharePercent");
  const threshold = number("thresholdPercent");
  const amount = text("amountMnt");
  const total = text("totalAmountMnt");
  if (share === null || threshold === null || amount === null || total === null || !/^\d+$/.test(amount) || !/^\d+$/.test(total)) {
    return { tiles, covered: 1, ratio: null };
  }
  // The rule compares exact integers; the shown share is rounded down.
  const reached = BigInt(amount) * 100n >= BigInt(total) * BigInt(threshold);
  tiles.push({ label: "Бүртгэгдсэн гэрээний дүнд эзлэх хувь", value: formatPercent(share), against: `${reached ? "≥" : "<"} ${threshold}%` });
  return { tiles, covered: 2, ratio: `${formatMntText(amount)} / ${formatMntText(total)}` };
}
