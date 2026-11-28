/**
 * /ersdel — how the risk index is computed: the two formulas, the three
 * scores, the category weights, the critical override, the bands, and all
 * 55 indicators of the team's workbook with what each one would take.
 *
 * Every number on the page is read from config.ts and catalogue.ts, so the
 * page cannot drift from the rules the import actually runs.
 *
 * Under the principles, the signal clusters graph shows which signals fired
 * together, on every project recorded: the page is the same for every
 * district and aimag, so the graph covers them all.
 */
import { DataTabs } from "@/components/data-tabs";
import { Link } from "@/components/link";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { card } from "@/components/card";
import { SignalClusters } from "@/components/signal-clusters";
import { cx } from "@/lib/cx";
import { getSignalClusterRows } from "@/lib/data/queries";
import { buildSignalClusters } from "@/lib/data/signal-clusters";
import { DISCLAIMER } from "@/lib/labels";
import { INDICATOR_CATALOGUE, type IndicatorState } from "@/lib/signals/catalogue";
import {
  CATEGORY_WEIGHTS,
  FAMILY_NAMES,
  FAMILY_RATIONALE,
  type IndicatorFamily,
  MIN_INDEX_COVERAGE,
  RISK_LEVELS,
  type RiskLevelKey,
} from "@/lib/signals/config";
import { RULE_TITLES } from "@/lib/signals/messages";

const FAMILIES = Object.keys(CATEGORY_WEIGHTS) as IndicatorFamily[];

const STATE_LABEL: Record<IndicatorState, string> = {
  live: "Тооцогдож байгаа",
  "needs-data": "Өгөгдөл дутуу",
  "not-planned": "Төлөвлөөгүй",
};

const STATE_CLASS: Record<IndicatorState, string> = {
  live: "bg-teal-50 text-teal-800 border-teal-200",
  "needs-data": "bg-indigo-50 text-indigo-800 border-indigo-500 border-dashed",
  "not-planned": "bg-slate-50 text-slate-800 border-slate-200",
};

/** The fill of each level on the scale: the same colours as the pill on a project's risk card. */
const LEVEL_CLASS: Record<RiskLevelKey, string> = {
  LOW: "bg-risk-low text-on-risk-low",
  MEDIUM: "bg-risk-medium text-on-risk-medium",
  HIGH: "bg-risk-high text-on-risk-high",
  VERY_HIGH: "bg-risk-very-high text-on-risk-very-high",
};

const MAX_WEIGHT = Math.max(...Object.values(CATEGORY_WEIGHTS));

const PRINCIPLES = [
  "Индекс бол шалгах дарааллыг тогтооход туслах хэмжүүр. Зөрчил, буруутай үйлдлийн нотолгоо биш.",
  "Бүх тоо тогтсон дүрэм, нийтэлсэн жингээр гарна. Хиймэл оюун, нууц оноо ашиглаагүй тул доорх томьёогоор гараар дахин тооцож болно.",
  "Мэдээлэл байхгүй индикаторыг 0 гэж тооцохгүй, хоосон үлдээж тооцооноос гаргана. Тиймээс индексийн хажууд хамрах хүрээг заавал хамт харуулна.",
  "Хамрах хүрээ хэт бага бол индексийн тоог огт харуулахгүй, зөвхөн индикаторуудыг жагсаана.",
];

function percent(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export async function RiskIndexPage() {
  const clusters = buildSignalClusters(await getSignalClusterRows("all"));
  const hubs = clusters.rules.filter((r) => r.hub);
  const live = INDICATOR_CATALOGUE.filter((e) => e.state === "live");
  const critical = INDICATOR_CATALOGUE.filter((e) => e.critical);
  const criticalLive = critical.filter((e) => e.state === "live");

  return (
    <div className="grid gap-8">
      <DataTabs current="/ersdel" />
      <PageHead scope="Өгөгдлийн тухай" title="Эрсдэлийн индекс">
        <p className="m-0 max-w-prose text-body text-fg-muted">
          Төсөл бүрийг багийн тогтоосон {INDICATOR_CATALOGUE.length} индикаторын жагсаалтаар шалгаж, 0-100
          хооронд нэг тоо гаргана. {DISCLAIMER}
        </p>
      </PageHead>

      <StatTiles>
        <StatTile label="Индикатор" value={INDICATOR_CATALOGUE.length} note="багийн хүснэгтэд" />
        <StatTile label="Одоо тооцогдож байгаа" value={live.length} note="бусдад өгөгдөл дутуу" />
        <StatTile
          label="Чухал дохио"
          value={`${criticalLive.length} / ${critical.length}`}
          note={criticalLive.length === 0 ? "одоогоор аль нь ч тооцогдохгүй" : "түвшинг дангаараа өргөх индикатор"}
        />
      </StatTiles>

      <section className={card("grid gap-4")} aria-labelledby="principles">
        <h2 id="principles" className="m-0 text-h2">
          Зарчим
        </h2>
        <ul className="m-0 grid list-disc gap-2 pl-5 text-body text-fg-muted">
          {PRINCIPLES.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      {clusters.projects.length > 0 ? (
        <SignalClusters data={clusters} heading="Хамт илэрдэг дохио">
          <p className="m-0">
            Дугуй бүр нэг төсөл, ромб бүр дохионы нэг дүрэм. Төслийг түүнд илэрсэн дохио бүртэй шугамаар холбосон тул
            ижил дохионууд илэрсэн төслүүд нэг дор бөөгнөрнө. {DISCLAIMER}
          </p>
          <p className="m-0">
            Зөвхөн «Илэрсэн» дохиог зурсан.{" "}
            {clusters.withoutFired > 0 ? `Нэг ч дохио илрээгүй ${clusters.withoutFired} төсөл зурагт ороогүй. ` : ""}
            {clusters.sharing > 0 ? `${clusters.sharing} төсөл өөр нэг төсөлтэй хоёр ба түүнээс олон ижил дохиотой.` : ""}
          </p>
          {hubs.length > 0 ? (
            <p className="m-0">
              {hubs.map((r) => `«${r.name}» дохио ${r.projectCount} төсөлд илэрсэн`).join("; ")}. Шугамыг нь зурвал бусад
              холбоог дарах тул зураагүй: ромб дээр нь заахад төслүүд нь тодорно. Өөр дохиогүй төслүүд түүний эргэн тойронд
              байна.
            </p>
          ) : null}
        </SignalClusters>
      ) : null}

      <section className={card("grid gap-4")} aria-labelledby="formula">
        <h2 id="formula" className="m-0 text-h2">
          Томьёо
        </h2>
        <ol className="m-0 grid list-decimal gap-3 pl-5 text-body">
          <li>
            <strong>Индикаторын оноо.</strong> Индикатор бүр 0 (илрээгүй), 0.5 (дунд) эсвэл 1 (өндөр) оноо
            авна. Шалгах өгөгдөл байхгүй бол оноо өгөхгүй, хоосон үлдээнэ. Хоосон индикатор тооцоонд орохгүй.
          </li>
          <li>
            <strong>Индикаторын жин.</strong> 1 = сул дохио, 2 = дунд, 3 = хүчтэй дохио.
          </li>
          <li>
            <strong>Ангиллын оноо.</strong>{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-small">
              S = Σ(жин × оноо) ÷ Σ(жин)
            </code>{" "}
            — зөвхөн оноотой индикаторуудаар. Үр дүн 0-1.
          </li>
          <li>
            <strong>Нийт индекс.</strong>{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-small">
              Индекс = 100 × Σ(ангиллын жин × S) ÷ Σ(оноотой ангиллын жин)
            </code>
            . Онооны индикатор огт байхгүй ангилал хуваарьт ч орохгүй.
          </li>
          <li>
            <strong>Чухал дохио.</strong> «Чухал» гэж тэмдэглэсэн {critical.length} индикаторын аль нэг нь 1
            оноо авбал индексээс үл хамааран түвшинг хамгийн багадаа «Өндөр» болгоно.{" "}
            {criticalLive.length === 0
              ? "Эдгээрийн аль нь ч одоогоор тооцогдохгүй байгаа тул энэ дүрэм хараахан ажиллахгүй."
              : `Одоогоор ${criticalLive.length} нь тооцогдож байна: ${criticalLive.map((e) => e.code).join(", ")}. Үлдсэнд нь хар жагсаалт, шүүхийн шийдвэр, улсын бүртгэлийн эзэмшигчийн өгөгдөл шаардлагатай.`}
          </li>
          <li>
            <strong>Хамрах хүрээ.</strong> Онооны индикаторын тоо ÷ тооцогдож чадах {live.length} индикатор.{" "}
            {percent(MIN_INDEX_COVERAGE)}-иас бага бол индексийн тоог харуулахгүй: хоёр гурван индикатор дээр
            тулгуурласан тоо нь хэмжилт биш, дүгнэлт мэт уншигдана.
          </li>
        </ol>
      </section>

      <section className={card("grid gap-4")} aria-labelledby="levels">
        <h2 id="levels" className="m-0 text-h2">
          Түвшин
        </h2>
        {/* One line from 0 to 100: each level is as wide as its band. The word and the range are under it, so
            the colour never stands alone; from 640px the word is also on the fill. */}
        <ul
          className="m-0 grid list-none gap-[3px] p-0"
          style={{
            gridTemplateColumns: RISK_LEVELS.map((level, i) => {
              const from = i === 0 ? 0 : RISK_LEVELS[i - 1]!.max;
              return `${(level.max === Infinity ? 100 : level.max) - from}fr`;
            }).join(" "),
          }}
        >
          {RISK_LEVELS.map((level, i) => {
            const from = i === 0 ? 0 : RISK_LEVELS[i - 1]!.max;
            const to = level.max === Infinity ? 100 : level.max;
            return (
              <li key={level.key} className="grid min-w-0 content-start gap-2">
                <span
                  className={cx(
                    "flex h-11 items-center rounded-sm px-3 text-small font-bold",
                    i === 0 && "rounded-l-lg",
                    i === RISK_LEVELS.length - 1 && "rounded-r-lg",
                    LEVEL_CLASS[level.key],
                  )}
                >
                  <span aria-hidden="true" className="hidden sm:inline">
                    {level.label}
                  </span>
                </span>
                <span className="grid gap-0.5">
                  <span className="text-meta font-bold sm:sr-only">{level.label}</span>
                  <span className="text-meta text-fg-muted tabular-nums">
                    {from} – {to === 100 ? 100 : to - 0.1}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="m-0 max-w-prose text-small text-fg-muted">
          Эдгээр босгыг багийн хүснэгтээс авсан. Бодит өгөгдөл хангалттай болсон үед тархалтыг хараад
          тохируулахаар төлөвлөсөн.
        </p>
      </section>

      <section className="grid gap-4" aria-labelledby="weights">
        <h2 id="weights" className="m-0 text-h2">
          Ангиллын жин
        </h2>
        {/* One card, so the weights can be compared: a bar per category, all one colour, scaled to the largest. */}
        <ul className={card("m-0 grid list-none gap-0")}>
          {FAMILIES.map((family) => {
            const entries = INDICATOR_CATALOGUE.filter((e) => e.family === family);
            const liveHere = entries.filter((e) => e.state === "live").length;
            return (
              <li key={family} className="grid gap-2 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[14rem_minmax(0,1fr)_3rem]">
                  <h3 className="m-0 text-h4">
                    {family}. {FAMILY_NAMES[family]}
                  </h3>
                  <div aria-hidden="true" className="col-span-2 row-start-2 h-2.5 overflow-hidden rounded-full bg-surface-muted sm:col-span-1 sm:row-start-auto">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(CATEGORY_WEIGHTS[family] / MAX_WEIGHT) * 100}%` }} />
                  </div>
                  <span className="text-amount tabular-nums sm:text-right">{CATEGORY_WEIGHTS[family]}%</span>
                </div>
                <p className="m-0 max-w-prose text-small text-fg-muted">{FAMILY_RATIONALE[family]}</p>
                <p className="m-0 text-meta text-fg-muted">
                  {liveHere} / {entries.length} индикатор тооцогдоно
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="grid gap-4" aria-labelledby="indicators">
        <div className="grid gap-2">
          <h2 id="indicators" className="m-0 text-h2">
            Бүх индикатор
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Багийн хүснэгтийн {INDICATOR_CATALOGUE.length} индикатор бүгд энд байна. Тооцогдохгүй байгаа нь юу
            дутуугаас болж байгааг мөр бүрт бичсэн. Дүрэм бүрийн нарийн нөхцөлийг{" "}
            <Link href="/argachlal">Аргачлал</Link> хуудаснаас үзнэ үү.
          </p>
        </div>
        {FAMILIES.map((family) => {
          const entries = INDICATOR_CATALOGUE.filter((e) => e.family === family);
          return (
            <section key={family} className={card("grid gap-0", { pad: "none" })} aria-labelledby={`family-${family}`}>
              <h3 id={`family-${family}`} className="m-0 border-b border-line px-4 py-3 text-h3 sm:px-5">
                {family}. {FAMILY_NAMES[family]}
              </h3>
              <ul className="m-0 grid list-none gap-0 p-0">
                {entries.map((e) => (
                  <li key={e.code} className="grid gap-2 border-b border-line px-4 py-4 last:border-b-0 sm:px-5">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-mono text-small font-bold text-link">{e.code}</span>
                      <span className="text-body font-medium">{e.title}</span>
                      <span
                        className={cx(
                          "ml-auto rounded-md border px-2.5 py-1 text-meta font-semibold whitespace-nowrap",
                          STATE_CLASS[e.state],
                        )}
                      >
                        {STATE_LABEL[e.state]}
                      </span>
                    </div>
                    <dl className="m-0 grid gap-1 text-small text-fg-muted sm:grid-cols-[8rem_1fr]">
                      <dt className="m-0 font-medium">1 оноо</dt>
                      <dd className="m-0">{e.high}</dd>
                      {e.medium ? (
                        <>
                          <dt className="m-0 font-medium">0.5 оноо</dt>
                          <dd className="m-0">{e.medium}</dd>
                        </>
                      ) : null}
                      <dt className="m-0 font-medium">Жин, төрөл</dt>
                      <dd className="m-0">
                        {e.weight} · {e.kind === "LEGAL" ? "Хуулийн зөрчил" : "Эрсдэлийн дохио"}
                        {e.critical ? " · Чухал дохио" : null}
                      </dd>
                      <dt className="m-0 font-medium">Эх сурвалж</dt>
                      <dd className="m-0">{e.legalBasis}</dd>
                      {e.state === "live" ? (
                        <>
                          <dt className="m-0 font-medium">Дүрэм</dt>
                          <dd className="m-0">{e.ruleIds.map((id) => RULE_TITLES[id] ?? id).join("; ")}</dd>
                        </>
                      ) : (
                        <>
                          <dt className="m-0 font-medium">Юу дутуу вэ</dt>
                          <dd className="m-0">{e.needs}</dd>
                        </>
                      )}
                    </dl>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </section>
    </div>
  );
}
