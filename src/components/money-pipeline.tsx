/**
 * The home page's money trail: the four steps as tabs, each with how many
 * projects have data at it ("79 / 119", never a percentage: a count of
 * records is not a measure of progress). The selected step says what is
 * recorded there, the question it answers, where the record comes from, and
 * links to the project list filtered to that step.
 */
import { ArrowRight, FileSignature, FileText, Gavel, Wallet } from "lucide-react";
import NextLink from "next/link";
import { buttonLinkClass } from "@/components/button";
import { Link } from "@/components/link";
import { STEP_LABELS } from "@/lib/labels";
import { STEP_PARAM, STEPS } from "@/lib/steps";
import { Tabs } from "./tabs";

const STEP_INFO = {
  budget: {
    icon: FileText,
    counted: "Төсөв бүртгэгдсэн",
    title: "Батлагдсан төсвөөс эхэлнэ",
    text: "Төсвийн баримтад туссан төслийн нэр, байршил, төсөвт өртгийг бүртгэнэ. Мөнгөний мөрийг холбох эхний алхам.",
    question: "Ямар ажилд, хэдэн төгрөг баталсан бэ?",
    source: "Батлагдсан төсөв",
  },
  tender: {
    icon: Gavel,
    counted: "Тендер олдсон",
    title: "Худалдан авах ажиллагааг холбоно",
    text: "Төсөлтэй холбоотой тендерийн зарлал, төсөвт өртөг, ирсэн үнийн саналыг бүртгэнэ. Тендер олдсон нь ажил эхэлсэн, дууссан гэсэн үг биш.",
    question: "Хэн санал өгсөн, хэн шалгарсан бэ?",
    source: "Тендерийн зарлал, үнийн санал",
  },
  contract: {
    icon: FileSignature,
    counted: "Гэрээ олдсон",
    title: "Гүйцэтгэгч ба гэрээний дүнг харна",
    text: "Шалгарсан нийлүүлэгчтэй байгуулсан гэрээг төсөл, тендертэй нь холбоно. Гэрээний дүн, хугацааг эх баримттай нь хамт үзүүлнэ.",
    question: "Хэн гүйцэтгэх, ямар дүнтэй, хэдийд дуусах вэ?",
    source: "Гэрээний бүртгэл",
  },
  funding: {
    icon: Wallet,
    counted: "Санхүүжилт олдсон",
    title: "Олгосон мөнгийг мөрдөнө",
    text: "Тухайн жилийн төсвөөс олгосон мөнгийг төсөлтэй холбоно. Ажлын биет гүйцэтгэл биш: мөнгө олгосон нь ажил хийгдсэн, хүлээлгэн өгсөн гэсэн баталгаа биш.",
    question: "Төсөлд хэдэн төгрөг олгосон бэ?",
    source: "Төсвийн гүйцэтгэлийн мэдээ",
  },
} as const;

export function MoneyPipeline({
  counts,
  total,
}: {
  /** Per step, in STEPS order, how many projects have data at it (lib/steps.ts stepCounts). */
  counts: number[];
  /** All projects. */
  total: number;
}) {
  return (
    <section aria-labelledby="trail" className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div className="grid gap-1">
          <p className="m-0 text-caption font-semibold tracking-wider text-link uppercase">Төсвөөс санхүүжилт хүртэл</p>
          <h2 id="trail" className="m-0 text-h2">
            Мөнгөний мөр
          </h2>
        </div>
        <p className="m-0 text-caption text-fg-muted tabular-nums">Улаанбаатар хот · {total} төсөл</p>
      </div>
      <div className="grid">
        <Tabs
          label="Мөнгөний мөрийн алхам"
          listClassName="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4 lg:gap-x-8"
          tabClassName="grid content-start gap-1 border-0 border-b-2 border-solid border-line bg-transparent p-0 pb-4 text-left text-fg hover:border-line-strong aria-selected:border-brand"
          items={STEPS.map((step, index) => {
            const info = STEP_INFO[step.key];
            const Icon = info.icon;
            return {
              key: step.key,
              tab: (
                <>
                  <span className="mb-2 flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-lg border border-line bg-surface text-fg-muted group-hover:text-link group-aria-selected:border-brand group-aria-selected:bg-brand group-aria-selected:text-on-brand">
                      <Icon aria-hidden="true" size={20} />
                    </span>
                    <span className="text-caption font-medium text-fg-muted tabular-nums">
                      {step.number} / {STEPS.length}
                    </span>
                  </span>
                  <span className="text-body font-semibold">{STEP_LABELS[step.key]}</span>
                  <span className="text-amount-lg tabular-nums">
                    {counts[index] ?? 0} <span className="text-small font-normal text-fg-muted">/ {total}</span>
                  </span>
                  <span className="text-caption text-fg-muted">{info.counted}</span>
                </>
              ),
              panel: (
                <div className="grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
                  <div className="grid content-start gap-3">
                    <p className="m-0 text-caption font-semibold text-link">
                      {step.number} · {STEP_LABELS[step.key]}
                    </p>
                    <h3 className="m-0 text-h3">{info.title}</h3>
                    <p className="m-0 max-w-[65ch] text-small text-fg-muted">{info.text}</p>
                    <p className="m-0 mt-1">
                      <NextLink href={`/tusul?${STEP_PARAM}=${step.key}`} className={buttonLinkClass("secondary")}>
                        Холбогдох төслүүд
                        <ArrowRight aria-hidden="true" size={16} />
                      </NextLink>
                    </p>
                  </div>
                  <dl className="m-0 grid content-start gap-4 border-l-2 border-brand-border pl-5">
                    <div className="grid gap-1">
                      <dt className="text-caption text-fg-muted">Шалгах асуулт</dt>
                      <dd className="m-0 text-small font-semibold">{info.question}</dd>
                    </div>
                    <div className="grid gap-1">
                      <dt className="text-caption text-fg-muted">Эх сурвалж</dt>
                      <dd className="m-0 text-small">{info.source}</dd>
                    </div>
                  </dl>
                </div>
              ),
            };
          })}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-4">
        <p className="m-0 max-w-[70ch] text-caption text-fg-muted">
          Тоо нь тухайн алхмын мэдээлэл олдсон төслийг заана. Ажлын гүйцэтгэл, төлбөрийн хэмжээ биш; алхам бүрийг тусад нь бүртгэнэ.
        </p>
        <Link href="/argachlal" block>
          Аргачлалыг унших
          <ArrowRight aria-hidden="true" size={16} className="ml-1" />
        </Link>
      </div>
    </section>
  );
}
