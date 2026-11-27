/**
 * The home page's money trail: the four steps side by side, each with how many
 * projects have data at it ("79 / 119", never a percentage: a count of
 * records is not a measure of progress). The steps are counted separately,
 * not as a funnel: a later step can have more projects than an earlier one.
 * Each links to the project list filtered to it; below them, the question
 * every step answers and the record it is answered from.
 */
import { ArrowRight, FileSignature, FileText, Gavel, Wallet } from "lucide-react";
import NextLink from "next/link";
import { buttonLinkClass } from "@/components/button";
import { Link } from "@/components/link";
import { STEP_LABELS } from "@/lib/labels";
import { STEP_PARAM, STEPS } from "@/lib/steps";

const STEP_INFO = {
  budget: {
    icon: FileText,
    counted: "Төсөв бүртгэгдсэн",
    question: "Ямар ажилд, хэдэн төгрөг баталсан бэ?",
    source: "Батлагдсан төсөв",
  },
  tender: {
    icon: Gavel,
    counted: "Тендер олдсон",
    question: "Хэн санал өгсөн, хэн шалгарсан бэ?",
    source: "Тендерийн зарлал, үнийн санал",
  },
  contract: {
    icon: FileSignature,
    counted: "Гэрээ олдсон",
    question: "Хэн гүйцэтгэх, ямар дүнтэй, хэдийд дуусах вэ?",
    source: "Гэрээний бүртгэл",
  },
  funding: {
    icon: Wallet,
    counted: "Санхүүжилт олдсон",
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
      <ol className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-5 p-0 lg:grid-cols-4 lg:gap-x-8">
        {STEPS.map((step, index) => {
          const info = STEP_INFO[step.key];
          const Icon = info.icon;
          return (
            <li key={step.key} className="group relative grid content-start gap-1 border-b-2 border-line pb-4 hover:border-brand">
              <span className="mb-2 flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-lg border border-line bg-surface text-fg-muted group-hover:text-link">
                  <Icon aria-hidden="true" size={20} />
                </span>
                <span className="text-caption font-medium text-fg-muted tabular-nums">
                  {step.number} / {STEPS.length}
                </span>
              </span>
              {/* The whole cell is the link to the projects with data at this step. */}
              <NextLink
                href={`/tusul?${STEP_PARAM}=${step.key}`}
                className="rounded-[2px] text-body font-semibold text-fg no-underline after:absolute after:inset-0 after:content-['']"
              >
                {STEP_LABELS[step.key]}
              </NextLink>
              <span className="text-amount-lg tabular-nums">
                {counts[index] ?? 0} <span className="text-small font-normal text-fg-muted">/ {total}</span>
              </span>
              <span className="text-caption text-fg-muted">{info.counted}</span>
            </li>
          );
        })}
      </ol>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10">
        <dl className="m-0 grid gap-3">
          {STEPS.map((step) => {
            const info = STEP_INFO[step.key];
            return (
              <div key={step.key} className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                <dt className="text-body font-semibold">
                  <span className="mr-2 text-caption font-medium text-fg-muted tabular-nums">{step.number}</span>
                  {info.question}
                </dt>
                <dd className="m-0 text-small text-fg-muted sm:text-right">{info.source}</dd>
              </div>
            );
          })}
        </dl>
        <NextLink href="/tusul" className={`${buttonLinkClass("primary")} justify-self-start`}>
          Төслүүд
          <ArrowRight aria-hidden="true" size={16} />
        </NextLink>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line pt-4">
        <p className="m-0 max-w-prose text-caption text-fg-muted">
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
