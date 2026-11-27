/**
 * The project's risk index: the number, its band, how much of the data it
 * rests on, and the score of each category. Computed when the page renders
 * from the signals shown below it (lib/signals/score.ts), so the two can
 * never disagree.
 *
 * Below the coverage floor there is no number, only the categories and a
 * line saying why. The card never says a project is corrupt: it says which
 * indicators asked to be checked.
 */
import { Link } from "@/components/link";
import { card } from "@/components/card";
import { cx } from "@/lib/cx";
import { CATEGORY_WEIGHTS, FAMILY_NAMES, MIN_INDEX_COVERAGE } from "@/lib/signals/config";
import { type ScoredSignal, scoreProject } from "@/lib/signals/score";

const LEVEL_CLASS: Record<string, string> = {
  LOW: "bg-not-fired-bg text-not-fired-text border-not-fired-border",
  MEDIUM: "bg-unverified-bg text-unverified-text border-unverified-border",
  HIGH: "bg-attention-bg text-attention-text border-attention-border",
  VERY_HIGH: "bg-fired-bg text-fired-text border-fired-border",
};

export function RiskIndexCard({ signals }: { signals: ScoredSignal[] }) {
  const index = scoreProject(signals);
  const families = index.families.filter((f) => f.live > 0);

  return (
    <section aria-labelledby="risk-index" className={card("grid gap-5")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1">
          <h2 id="risk-index" className="m-0 scroll-mt-4 text-h2">
            Эрсдэлийн индекс
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Багийн {index.workbookCount} индикаторын жагсаалтаас одоо тооцогдож чадах {index.liveCount}-г
            шалгасан дүн. Шалгах дарааллыг тогтооход туслах хэмжүүр, зөрчлийн нотолгоо биш.{" "}
            <Link href="/ersdel">Томьёог үзэх</Link>
          </p>
        </div>
        {/* A critical indicator sets the level on its own, so the level can
            be there with no number beside it. */}
        {index.level ? (
          <div className="grid justify-items-end gap-1">
            {index.value !== null ? (
              <span className="text-h1 leading-none font-bold tabular-nums">{index.value}</span>
            ) : null}
            <span className={cx("rounded-full border px-2.5 py-0.5 text-small font-medium", LEVEL_CLASS[index.level.key])}>
              {index.level.label}
            </span>
          </div>
        ) : null}
      </div>

      <dl className="m-0 grid gap-1 text-small sm:grid-cols-[12rem_1fr]">
        <dt className="m-0 font-medium">Мэдээллийн хамрах хүрээ</dt>
        <dd className="m-0 text-fg-muted">
          {index.coveredCount} / {index.liveCount} индикатор ({Math.round(index.coverage * 100)}%)
        </dd>
      </dl>

      {index.suppressed === "low_coverage" ? (
        <p className="m-0 max-w-prose rounded-lg border border-dashed border-not-computable-border bg-not-computable-bg p-3 text-small text-not-computable-text">
          Хамрах хүрээ {Math.round(MIN_INDEX_COVERAGE * 100)}%-иас бага тул нэгдсэн оноог харуулахгүй байна.
          Цөөн индикатор дээр тулгуурласан тоо нь хэмжилт биш, дүгнэлт мэт уншигдана. Доорх ангиллын оноо, дохио
          бүр хэвээр байна.
        </p>
      ) : null}

      {index.liftedByCritical ? (
        <p className="m-0 max-w-prose rounded-lg border border-fired-border bg-fired-bg p-3 text-small text-fired-text">
          Чухал дохио илэрсэн тул түвшинг хамгийн багадаа «Өндөр» болгов:{" "}
          {index.criticalFired.map((i) => `${i.entry.code} ${i.entry.title}`).join("; ")}.
        </p>
      ) : null}

      <ul className="m-0 grid list-none gap-2 p-0">
        {families.map((f) => (
          <li key={f.family} className="grid gap-1">
            <div className="flex items-baseline justify-between gap-3 text-small">
              <span className="font-medium">
                {f.family}. {FAMILY_NAMES[f.family]}
                <span className="font-normal text-fg-muted"> · жин {CATEGORY_WEIGHTS[f.family]}%</span>
              </span>
              <span className="text-fg-muted tabular-nums">
                {f.score === null ? "мэдээлэл алга" : f.score.toFixed(2)} · {f.covered}/{f.live}
              </span>
            </div>
            {/* The bar is the category's score, not its weight: an empty track means nothing was computable. */}
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
              <div
                className={cx("h-full rounded-full", f.score === null ? "bg-transparent" : "bg-attention-text")}
                style={{ width: `${Math.round((f.score ?? 0) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
