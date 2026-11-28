/**
 * The project's risk index: the number, its band, how much of the data it
 * rests on, and the score of each of the 14 core indicators. Computed when
 * the page renders from the signals shown below it (lib/signals/score.ts),
 * so the two can never disagree.
 *
 * Below the coverage floor there is no number, only the indicators and a
 * line saying why. The card never says a project is corrupt: it says which
 * indicators asked to be checked.
 */
import { Link } from "@/components/link";
import { card } from "@/components/card";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { MIN_INDEX_COVERAGE, MIN_INDEX_INDICATORS, RISK_LEVELS } from "@/lib/signals/config";
import { describeSignal } from "@/lib/signals/messages";
import type { SignalStatus } from "@/generated/prisma/enums";
import type { Json } from "@/lib/signals/types";
import { type ScoredIndicator, type ScoredSignal, scoreProject } from "@/lib/signals/score";

const LEVEL_CLASS: Record<string, string> = {
  LOW: "bg-risk-low text-on-risk-low border-risk-low",
  MEDIUM: "bg-risk-medium text-on-risk-medium border-risk-medium",
  HIGH: "bg-risk-high text-on-risk-high border-risk-high",
  VERY_HIGH: "bg-risk-very-high text-on-risk-very-high border-risk-very-high",
};

/** A stored signal: its score, and the status and inputs its reason is read from. */
type IndexSignal = ScoredSignal & { status: SignalStatus; inputs: unknown };

/**
 * Why the indicators without a score have none: each distinct reason once,
 * with the codes it holds back. Filling these in makes more of the index
 * computable; it does not promise a better number.
 */
function missingData(signals: IndexSignal[], index: ReturnType<typeof scoreProject>) {
  const reasons = new Map<string, string[]>();
  for (const indicator of index.indicators) {
    if (indicator.score !== null || indicator.notApplicable) continue;
    if (indicator.entry.needs !== null) {
      reasons.set(indicator.entry.needs, [indicator.entry.code]);
      continue;
    }
    for (const signal of signals) {
      if (!indicator.ruleIds.includes(signal.ruleId)) continue;
      const reason = describeSignal({ ruleId: signal.ruleId, status: signal.status, inputs: signal.inputs as Json }).reason;
      if (reason === null) continue;
      const codes = reasons.get(reason) ?? [];
      if (!codes.includes(indicator.entry.code)) codes.push(indicator.entry.code);
      reasons.set(reason, codes);
    }
  }
  return [...reasons].map(([reason, codes]) => ({ reason, codes })).sort((a, b) => b.codes.length - a.codes.length);
}

/** An indicator's score as the workbook writes it: 1, 0.5, 0, Х, or blank. */
function ScoreMark({ indicator }: { indicator: ScoredIndicator }) {
  if (indicator.score === null) {
    return indicator.notApplicable ? (
      <span className="text-fg-muted" title="Энэ төсөлд хамаарахгүй">
        Х
      </span>
    ) : (
      <span className="text-fg-muted" title="Мэдээлэл алга">
        —
      </span>
    );
  }
  return (
    <span className={cx("tabular-nums", indicator.score > 0 ? "font-semibold text-fired-text" : "text-fg-muted")}>
      {indicator.score}
    </span>
  );
}

/** One recorded entry of the index's past (ProjectRiskIndexHistory). */
export type IndexHistoryEntry = {
  asOfDate: Date;
  value: number | null;
  level: string | null;
  coveredCount: number;
  liveCount: number;
  fingerprint: string;
};

export function RiskIndexCard({ signals, history = [] }: {
  signals: IndexSignal[];
  /** Oldest first. Only the entries scored by the same rules as the latest one are shown. */
  history?: IndexHistoryEntry[];
}) {
  const current = history[history.length - 1]?.fingerprint;
  const comparable = history.filter((h) => h.fingerprint === current);
  const olderRules = history.length - comparable.length;
  const index = scoreProject(signals);
  const notApplicable = index.indicatorCount - index.applicableCount;
  const missing = missingData(signals, index);

  return (
    <section aria-labelledby="risk-index" className={card("grid gap-5")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1">
          <h2 id="risk-index" className="m-0 scroll-mt-4 text-h2">
            Эрсдэлийн индекс
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Багийн үндсэн {index.indicatorCount} индикатороор шалгасан дүн. Шалгах дарааллыг тогтооход туслах
            хэмжүүр, зөрчлийн нотолгоо биш.{" "}
            <Link href="/ersdel">Индекс тооцох аргачлал →</Link>
          </p>
        </div>
        {/* A critical indicator sets the level on its own, so the level can
            be there with no number beside it. */}
        {index.level ? (
          <div className="grid justify-items-end gap-1">
            {index.value !== null ? (
              <span className="text-h1 leading-none font-bold tabular-nums">{index.value}</span>
            ) : null}
            <span className={cx("rounded-full border px-3 py-0.5 text-small font-semibold", LEVEL_CLASS[index.level.key])}>
              {index.level.label}
            </span>
          </div>
        ) : null}
      </div>

      <dl className="m-0 grid gap-1 text-small sm:grid-cols-[12rem_1fr]">
        <dt className="m-0 font-medium">Мэдээллийн хамрах хүрээ</dt>
        <dd className="m-0 text-fg-muted">
          {index.coveredCount} / {index.applicableCount} индикатор, жингээр {Math.round(index.coverage * 100)}%
          {notApplicable > 0 ? ` (${notApplicable} индикатор энэ төсөлд хамаарахгүй)` : null}
        </dd>
      </dl>

      {index.suppressed === "too_few_indicators" ? (
        <p className="m-0 max-w-prose rounded-lg border border-dashed border-not-computable-border bg-not-computable-bg p-3 text-small text-not-computable-text">
          {MIN_INDEX_INDICATORS}-аас цөөн индикатор тооцогдсон тул нэгдсэн оноог харуулахгүй байна. Бусад индикатор энэ
          төсөлд хамаарахгүй тул хамрах хүрээ хангалттай мэт харагдах боловч нэг хоёр индикатор дээр тулгуурласан тоо
          нь хэмжилт биш. Доорх индикатор, дохио бүр хэвээр байна.
        </p>
      ) : null}

      {index.suppressed === "low_coverage" ? (
        <p className="m-0 max-w-prose rounded-lg border border-dashed border-not-computable-border bg-not-computable-bg p-3 text-small text-not-computable-text">
          Хамрах хүрээ {Math.round(MIN_INDEX_COVERAGE * 100)}%-иас бага тул нэгдсэн оноог харуулахгүй байна.
          Цөөн индикатор дээр тулгуурласан тоо нь хэмжилт биш, дүгнэлт мэт уншигдана. Доорх индикатор, дохио бүр
          хэвээр байна.
        </p>
      ) : null}

      {index.liftedByCritical ? (
        <p className="m-0 max-w-prose rounded-lg border border-fired-border bg-fired-bg p-3 text-small text-fired-text">
          Чухал дохио илэрсэн тул түвшинг хамгийн багадаа «Өндөр» болгов:{" "}
          {index.criticalFired.map((i) => `${i.entry.code} ${i.entry.title}`).join("; ")}.
        </p>
      ) : null}

      <div className="grid gap-4">
        {index.stages.map((stage) => (
          <div key={stage.stage} className="grid gap-1.5">
            <h3 className="m-0 text-meta font-semibold text-fg-muted">
              {stage.stage}. {stage.name}
            </h3>
            <ul className="m-0 grid list-none gap-1 p-0 text-small">
              {stage.indicators.map((i) => (
                <li key={i.entry.code} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3">
                  <span className="text-fg-muted tabular-nums">{i.entry.code}</span>
                  <span>
                    {i.entry.title}
                    <span className="text-fg-muted">
                      {" "}
                      · жин {i.entry.weight}
                      {i.entry.critical ? " · чухал дохио" : null}
                    </span>
                  </span>
                  <ScoreMark indicator={i} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="m-0 text-meta text-fg-muted">
        1 · өндөр эрсдэлийн нөхцөл илэрсэн · 0.5 · дунд · 0 · илрээгүй · Х · энэ төсөлд хамаарахгүй · — · мэдээлэл алга
      </p>

      {missing.length > 0 ? (
        <div className="grid gap-2 border-t border-line pt-4">
          <h3 className="m-0 text-h4">Индексийг бүрэн тооцоход дутуу мэдээлэл</h3>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Эдгээр мэдээлэл нийтлэгдвэл илүү олон индикатор тооцогдоно. Оноо аль тийш өөрчлөгдөхийг урьдчилан хэлэх
            боломжгүй.
          </p>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-small">
            {missing.map((m) => (
              <li key={m.reason} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>{m.reason}</span>
                <span className="text-meta text-fg-muted tabular-nums">{m.codes.join(", ")}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {comparable.length > 0 ? (
        <div className="grid gap-2 border-t border-line pt-4">
          <h3 className="m-0 text-h4">Түүхэн индекс</h3>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Өгөгдөл шинэчлэгдэх үед индекс өөрчлөгдсөн өдрүүд.
            {comparable.length === 1 ? " Анх бүртгэснээс хойш өөрчлөгдөөгүй." : null}
            {olderRules > 0 ? ` Өөр томьёогоор тооцсон өмнөх ${olderRules} бүртгэлийг харьцуулах боломжгүй тул оруулаагүй.` : null}
          </p>
          <ol className="m-0 grid list-none gap-1.5 p-0 text-small">
            {comparable.map((h, i) => (
              <li key={i} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4">
                <time dateTime={formatDate(h.asOfDate) ?? undefined} className="text-fg-muted tabular-nums">
                  {formatDate(h.asOfDate)}
                </time>
                <span>
                  {h.value === null ? (
                    <span className="text-fg-muted">оноо гаргаагүй</span>
                  ) : (
                    <span className="font-semibold tabular-nums">{h.value}</span>
                  )}
                  {h.level ? <> · {RISK_LEVELS.find((l) => l.key === h.level)?.label ?? h.level}</> : null}
                </span>
                <span className="text-meta text-fg-muted tabular-nums">
                  {h.coveredCount} / {h.liveCount} индикатор
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
