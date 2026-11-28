import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Badge } from "@/components/badge";
import { card } from "@/components/card";
import { DataTabs } from "@/components/data-tabs";
import { Link } from "@/components/link";
import { PageHead } from "@/components/page-head";
import { chatEnabled } from "@/lib/chat/client";
import { cx } from "@/lib/cx";
import { CHAT, DISCLAIMER } from "@/lib/labels";
import { RULE_TITLES } from "@/lib/signals/messages";
import { METHODOLOGY } from "@/lib/signals/methodology";
import { RULES } from "@/lib/signals/rules";
import { REPEAT_WINNER } from "@/lib/signals/supplier-rules";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";

export const metadata: Metadata = { title: "Аргачлал" };

const CATEGORY = new Map<string, (typeof SIGNAL_CATEGORIES)[number]>([
  ...RULES.map((r) => [r.id, r.category] as const),
  [REPEAT_WINNER.id, REPEAT_WINNER.category],
]);

const PRINCIPLES = [
  "Дохио бол шалгах шалтгаан. Зөрчил, буруутай үйлдлийн нотолгоо биш.",
  "Дохио бүр тогтсон дүрмээр тооцогдоно. Хиймэл оюун, таамаг, нууц оноо ашиглаагүй тул томьёо, оролтын тоог харж гараар дахин тооцож болно.",
  "«Татгалзсан» мөрийг аль ч тооцоонд оруулахгүй. «Баталгаажаагүй» мөр тооцоонд орох бөгөөд үр дүн түүнээс шалтгаалж байвал «Эх баримттай тулгаж шалгаагүй өгөгдөлд тулгуурласан» гэж тэмдэглэнэ.",
  "Мэдээлэл дутуу бол дүрмийг сулруулахгүй, «Тооцох боломжгүй» гэж шалтгаантай нь харуулна. Хоосон нүдийг таамгаар нөхөхгүй.",
  "«Өнөөдөр» гэдэг нь хуудасны доод хэсэгт бичсэн өгөгдлийн огноо.",
  "Санхүүжилтийн гүйцэтгэлийн хувь нь тухайн жилийн төсвөөс олгосон мөнгөний хувь. Ажлын биет гүйцэтгэл гэж аль ч дүрэм уншихгүй.",
];

const CATEGORY_NOTE = {
  ATTENTION: "Өгөгдөл байгаа бөгөөд түүнд нягтлах шаардлагатай зүйл ажиглагдсан.",
  DATA_GAP: "Мөнгөний мөрийн аль нэг шатны мэдээлэл олдоогүй эсвэл хуучирсан.",
} as const;

export default function MethodologyPage() {
  // Described only where the assistant is on (lib/chat/client.ts).
  const assistant = chatEnabled();
  const byCategory = SIGNAL_CATEGORIES.map((category) => ({
    category,
    entries: METHODOLOGY.filter((m) => CATEGORY.get(m.ruleId) === category),
  }));

  return (
    <div className="grid gap-8">
      <DataTabs current="/argachlal" />
      <PageHead scope="Өгөгдлийн тухай" title="Аргачлал">
        <p className="m-0 max-w-prose">
          Tenderly-ийн дохио бүр юуг юутай харьцуулдаг, ямар босготой, хэзээ тооцох боломжгүй болдог, олон улсын аль
          үзүүлэлттэй харгалздагийг энд жагсаав.
        </p>
        <p className="m-0 text-small text-fg-muted">{DISCLAIMER}</p>
      </PageHead>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="grid min-w-0 gap-8">
          <section aria-labelledby="principles" className={card("grid gap-4")}>
            <h2 id="principles" className="m-0 scroll-mt-4 text-h3">
              Баримтлах зарчим
            </h2>
            <ul className="m-0 grid list-none gap-3 p-0">
              {PRINCIPLES.map((p) => (
                <li key={p} className="flex gap-3">
                  <CircleCheck aria-hidden="true" size={18} className="mt-[3px] flex-none text-link" />
                  <span className="max-w-prose">{p}</span>
                </li>
              ))}
            </ul>
          </section>

          {byCategory.map(({ category, entries }) => {
            const { Icon, className: tone } = STATES[category];
            return (
              <section key={category} aria-labelledby={`rules-${category}`} className="grid gap-4">
                <div className="grid gap-1">
                  <h2 id={`rules-${category}`} className="m-0 scroll-mt-4 text-h2">
                    «{STATES[category].label}» дохио
                  </h2>
                  <p className="m-0 text-small text-fg-muted">{CATEGORY_NOTE[category]}</p>
                </div>
                {entries.map((m) => (
                  <article key={m.ruleId} id={m.ruleId} className={card("grid scroll-mt-4 gap-4")}>
                    <div className="flex items-start gap-3">
                      <span aria-hidden="true" className={cx("grid size-9 flex-none place-items-center rounded-lg border", tone)}>
                        <Icon size={18} />
                      </span>
                      <div className="grid gap-1.5">
                        <h3 className="m-0 text-h4">{RULE_TITLES[m.ruleId] ?? m.ruleId}</h3>
                        <div>
                          <Badge state={category} />
                        </div>
                      </div>
                    </div>
                    <dl className="m-0 grid gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                      <Row label="Илрэх нөхцөл">{m.formula}</Row>
                      <Row label="Тооцох боломжгүй">{m.notComputable}</Row>
                      <Row label="Хамрах хүрээ">
                        {m.ruleId === REPEAT_WINNER.id ? "Нийлүүлэгч бүрээр, бүх төслийн гэрээн дээр" : "Төсөл бүрээр"}
                      </Row>
                      <Row label="Open Contracting үзүүлэлт">
                        {m.indicator ? (
                          <>
                            <Link href={m.indicator.url} external>
                              {m.indicator.code} {m.indicator.name}
                            </Link>
                            . {m.indicator.note}
                          </>
                        ) : (
                          m.noIndicator
                        )}
                      </Row>
                    </dl>
                  </article>
                ))}
              </section>
            );
          })}

          {assistant ? (
            <section aria-labelledby="assistant" className={card("grid gap-3")}>
              <h2 id="assistant" className="m-0 scroll-mt-4 text-h3">
                «{CHAT.title}» туслах
              </h2>
              <ul className="m-0 grid max-w-prose-wide list-disc gap-2 pl-5">
                <li>Туслах нь хиймэл оюун. Асуулт бүрд сайтын өгөгдлийн сангаас хайлт хийж, олдсон бүртгэлээс хариулт бэлтгэнэ; өөр мэдээлэл ашиглахгүй.</li>
                <li>Тоо, нийлбэр, эрэмбийг програм тооцдог, хиймэл оюун зөвхөн үгээр илэрхийлнэ. Хариултын доорх холбоос нь хайлтад уншсан бүртгэл юм.</li>
                <li>Хариулт алдаатай байж болно. Холбоосоор орж эх сурвалжаас нь шалгаарай. {DISCLAIMER}</li>
                <li>Таны асуулт, тухайн харилцан яриа Anthropic компанийн үйлчилгээнд илгээгдэнэ. Сайт өөрөө яриаг хадгалахгүй; хуудсыг дахин ачаалахад арилна.</li>
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="reference" className="grid gap-2 rounded-xl border border-brand-border bg-brand-soft p-4 sm:p-6">
            <h2 id="reference" className="m-0 scroll-mt-4 text-h4">
              Харьцуулсан эх сурвалж
            </h2>
            <p className="m-0 max-w-prose-wide">
              Үзүүлэлтийн код, нэрийг Open Contracting Partnership-ийн{" "}
              <Link href="https://cardinal.readthedocs.io/en/latest/cli/indicators/index.html" external>
                Cardinal
              </Link>{" "}
              сангаас авсан. Тус байгууллагын{" "}
              <Link href="https://www.open-contracting.org/wp-content/uploads/2024/12/OCP2024-RedFlagProcurement-1.pdf" external>
                эрсдэлийн үзүүлэлтийн гарын авлага
              </Link>{" "}
              «үзүүлэлт нь эрсдэлийг заана, хууль бус үйлдлийн нотолгоо биш» гэсэн зарчмыг баримталдаг.
            </p>
          </section>
        </div>

        <nav aria-label="Энэ хуудсанд" className={card("hidden gap-4 lg:sticky lg:top-22 lg:grid", { pad: "md" })}>
          <p className="m-0 text-caption tracking-wider text-fg-muted uppercase">Энэ хуудсанд</p>
          <a href="#principles" className={TOC_LINK}>
            Баримтлах зарчим
          </a>
          {byCategory.map(({ category, entries }) => (
            <div key={category} className="grid gap-1.5 border-t border-line pt-3">
              <a href={`#rules-${category}`} className={cx(TOC_LINK, "font-semibold text-fg")}>
                «{STATES[category].label}» дохио
              </a>
              <ul className="m-0 grid list-none gap-1.5 p-0">
                {entries.map((m) => (
                  <li key={m.ruleId}>
                    <a href={`#${m.ruleId}`} className={TOC_LINK}>
                      {RULE_TITLES[m.ruleId] ?? m.ruleId}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {assistant ? (
            <a href="#assistant" className={cx(TOC_LINK, "border-t border-line pt-3")}>
              «{CHAT.title}» туслах
            </a>
          ) : null}
          <a href="#reference" className={cx(TOC_LINK, "border-t border-line pt-3")}>
            Харьцуулсан эх сурвалж
          </a>
        </nav>
      </div>
    </div>
  );
}

const TOC_LINK = "rounded-[2px] text-small text-fg-muted no-underline hover:text-link hover:underline";

/** One labelled fact of a rule, as running text. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="m-0 max-w-prose">{children}</dd>
    </>
  );
}
