/**
 * /ersdel — how the risk index is computed: the formula, the three scores,
 * the "not applicable" mark, the critical override, the bands, the 14 core
 * indicators the number counts, and the workbook's full list of 55 with
 * what each one would take.
 *
 * Every number on the page is read from config.ts, core.ts and catalogue.ts, so the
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
  FAMILY_NAMES,
  type IndicatorFamily,
  MIN_INDEX_COVERAGE,
  MIN_INDEX_INDICATORS,
  RISK_LEVELS,
  type RiskLevelKey,
} from "@/lib/signals/config";
import { CORE_INDICATORS, CORE_WEIGHT, type CoreStage, STAGE_NAMES } from "@/lib/signals/core";
import { RULE_TITLES } from "@/lib/signals/messages";

const FAMILIES = Object.keys(FAMILY_NAMES) as IndicatorFamily[];
const STAGES = (Object.keys(STAGE_NAMES) as unknown as string[]).map((k) => Number(k) as CoreStage);

/** The core indicator that took a code of the full list into the index, if one did. */
const CORE_OF = new Map(CORE_INDICATORS.flatMap((i) => i.replaces.map((code) => [code, i.code] as const)));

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

const PRINCIPLES = [
  "Индекс бол шалгах дарааллыг тогтооход туслах хэмжүүр. Зөрчил, буруутай үйлдлийн нотолгоо биш.",
  "Бүх тоо тогтсон дүрэм, нийтэлсэн жингээр гарна. Хиймэл оюун, нууц оноо ашиглаагүй тул доорх томьёогоор гараар дахин тооцож болно.",
  "Мэдээлэл байхгүй индикаторыг 0 гэж тооцохгүй, хоосон үлдээж тооцооноос гаргана. Тиймээс индексийн хажууд хамрах хүрээг заавал хамт харуулна.",
  "«Олдоогүй» гэсэн дохио зөвхөн тухайн баримтыг хайсан, олдоогүй гэж тэмдэглэсэн үед илэрнэ. Хайгаагүй баримтыг эрсдэл гэж оноохгүй.",
  "Хамрах хүрээ хэт бага бол индексийн тоог огт харуулахгүй, зөвхөн индикаторуудыг жагсаана.",
];

function percent(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export async function RiskIndexPage() {
  const clusters = buildSignalClusters(await getSignalClusterRows("all"));
  const hubs = clusters.rules.filter((r) => r.hub);
  const live = CORE_INDICATORS.filter((i) => i.rules.length > 0);
  const critical = CORE_INDICATORS.filter((i) => i.critical);

  return (
    <div className="grid gap-8">
      <DataTabs current="/ersdel" />
      <PageHead scope="Өгөгдлийн тухай" title="Эрсдэлийн индекс">
        <p className="m-0 max-w-prose text-body text-fg-muted">
          Төсөл бүрийг багийн тогтоосон үндсэн {CORE_INDICATORS.length} индикатороор шалгаж, 0-100 хооронд нэг
          тоо гаргана. {DISCLAIMER}
        </p>
      </PageHead>

      <StatTiles>
        <StatTile label="Үндсэн индикатор" value={CORE_INDICATORS.length} note={`нийт жин ${CORE_WEIGHT}`} />
        <StatTile label="Дүрэмтэй" value={live.length} note="үлдсэнд өгөгдөл дутуу" />
        <StatTile label="Чухал дохио" value={critical.length} note="түвшинг дангаараа өргөх индикатор" />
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
            <strong>Хамаарахгүй (Х).</strong> Тухайн алхам төсөлд огт байхгүй бол индикаторыг Х гэж тэмдэглэнэ:
            нэг л санал ирсэн тендерт үнийн саналуудыг харьцуулах боломжгүй, гэрээг хайсан ч олдоогүй төсөлд
            гэрээний дараах индикатор хамаарахгүй. Х нь оноо ч биш, дутуу мэдээлэл ч биш.
          </li>
          <li>
            <strong>Индикаторын жин.</strong> 2 = дунд, 3 = хүчтэй дохио. Нийт жин {CORE_WEIGHT}.
          </li>
          <li>
            <strong>Индекс.</strong>{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-small">
              Индекс = 100 × Σ(жин × оноо) ÷ Σ(оноотой индикаторын жин)
            </code>
            . Ангилал, дэд оноо байхгүй: {CORE_INDICATORS.length} индикаторыг шууд жигнэнэ.
          </li>
          <li>
            <strong>Чухал дохио.</strong> {critical.map((i) => `${i.code} (${i.title})`).join(", ")}: эдгээрийн аль
            нэг нь 1 оноо авбал индексээс үл хамааран түвшинг хамгийн багадаа «Өндөр» болгоно. Хамрах хүрээ бага байсан ч
            энэ дүрэм үйлчилнэ.
          </li>
          <li>
            <strong>Хамрах хүрээ.</strong>{" "}
            <code className="rounded bg-surface-muted px-1.5 py-0.5 text-small">
              Оноотой индикаторын жин ÷ хамаарах индикаторын жин
            </code>
            . Х гэж тэмдэглэсэн индикатор хуваарьт орохгүй, хоосон нь орно. {percent(MIN_INDEX_COVERAGE)}-иас бага бол
            индексийн тоог харуулахгүй: хоёр гурван индикатор дээр тулгуурласан тоо нь хэмжилт биш, дүгнэлт мэт
            уншигдана. Мөн {MIN_INDEX_INDICATORS}-аас цөөн индикатор оноотой бол хамрах хүрээнээс үл хамааран тоог
            харуулахгүй: ихэнх индикатор Х болсон төсөлд ганц индикатор хамрах хүрээний талыг эзэлж болно. Энэ хоёр
            дахь босго багийн хүснэгтэд байхгүй, сайтын нэмэлт.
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

      <section className="grid gap-4" aria-labelledby="core">
        <div className="grid gap-2">
          <h2 id="core" className="m-0 text-h2">
            Үндсэн {CORE_INDICATORS.length} индикатор
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Индекс зөвхөн эдгээрийг тоолно. Худалдан авалтын таван үе шатаар бүлэглэсэн. Багийн хүснэгтээс зөрсөн
            газар бүрийг «Тайлбар» мөрөнд шалтгаантай нь бичсэн.
          </p>
        </div>
        {STAGES.map((stage) => (
          <section key={stage} className={card("grid gap-0", { pad: "none" })} aria-labelledby={`stage-${stage}`}>
            <h3 id={`stage-${stage}`} className="m-0 border-b border-line px-4 py-3 text-h3 sm:px-5">
              {stage}. {STAGE_NAMES[stage]}
            </h3>
            <ul className="m-0 grid list-none gap-0 p-0">
              {CORE_INDICATORS.filter((i) => i.stage === stage).map((i) => (
                <li key={i.code} className="grid gap-2 border-b border-line px-4 py-4 last:border-b-0 sm:px-5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-mono text-small font-bold text-link">{i.code}</span>
                    <span className="text-body font-medium">{i.title}</span>
                    <span
                      className={cx(
                        "ml-auto rounded-md border px-2.5 py-1 text-meta font-semibold whitespace-nowrap",
                        STATE_CLASS[i.rules.length > 0 ? "live" : "needs-data"],
                      )}
                    >
                      {STATE_LABEL[i.rules.length > 0 ? "live" : "needs-data"]}
                    </span>
                  </div>
                  <dl className="m-0 grid gap-1 text-small text-fg-muted sm:grid-cols-[8rem_1fr]">
                    <dt className="m-0 font-medium">1 оноо</dt>
                    <dd className="m-0">{i.high}</dd>
                    {i.medium ? (
                      <>
                        <dt className="m-0 font-medium">0.5 оноо</dt>
                        <dd className="m-0">{i.medium}</dd>
                      </>
                    ) : null}
                    <dt className="m-0 font-medium">Хэзээ тооцох</dt>
                    <dd className="m-0">{i.when}</dd>
                    <dt className="m-0 font-medium">Жин</dt>
                    <dd className="m-0">
                      {i.weight}
                      {i.critical ? " · Чухал дохио" : null} · {i.trail}
                    </dd>
                    {i.rules.length > 0 ? (
                      <>
                        <dt className="m-0 font-medium">Дүрэм</dt>
                        <dd className="m-0">{i.rules.map((r) => RULE_TITLES[r.id] ?? r.id).join("; ")}</dd>
                      </>
                    ) : (
                      <>
                        <dt className="m-0 font-medium">Юу дутуу вэ</dt>
                        <dd className="m-0">{i.needs}</dd>
                      </>
                    )}
                    {i.note ? (
                      <>
                        <dt className="m-0 font-medium">Тайлбар</dt>
                        <dd className="m-0">{i.note}</dd>
                      </>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section className="grid gap-4" aria-labelledby="indicators">
        <div className="grid gap-2">
          <h2 id="indicators" className="m-0 text-h2">
            Дэлгэрэнгүй жагсаалт
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Багийн хүснэгтийн бүрэн жагсаалтын {INDICATOR_CATALOGUE.length} индикатор. Индекс эдгээрийг тоолохгүй:
            үндсэн индикаторт орсон нь аль кодод орсныг мөр бүрт заасан, бусад нь төслийн хуудсанд дохио хэлбэрээр
            харагдана. Үндсэн индикаторт орсон кодын нөхцөлийг дээрх үндсэн жагсаалтын босгоор тооцно. Тооцогдохгүй
            байгаа нь юу дутуугаас болж байгааг бичсэн. Дүрэм бүрийн нарийн нөхцөлийг{" "}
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
                      <dt className="m-0 font-medium">Төрөл</dt>
                      <dd className="m-0">
                        {e.kind === "LEGAL" ? "Хуулийн зөрчил" : "Эрсдэлийн дохио"}
                        {CORE_OF.has(e.code) ? ` · үндсэн индексийн ${CORE_OF.get(e.code)}` : null}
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
