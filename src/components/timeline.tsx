/**
 * The four timeline steps of a project page. Every fact shows its source;
 * UNVERIFIED rows are marked; a step without rows shows the search status.
 */
import type { ReactNode } from "react";
import type { SearchStatus } from "@/generated/prisma/enums";
import { resolveBudgets } from "@/lib/budget/effective";
import type { ProjectPageData } from "@/lib/data/queries";
import { formatDate, formatMnt, formatPercent } from "@/lib/format";
import {
  AMOUNT_SCOPE,
  BID_LIST_STATUS,
  BUDGET_KIND,
  BUDGET_LEVEL,
  EVALUATION_STATUS,
  MATCH_METHOD,
  STEP_LABELS,
  TENDER_STATUS,
} from "@/lib/labels";
import { parseFundingNote } from "@/lib/funding";
import { missingNote, stepState } from "@/lib/steps";
import { Card, Facts, Missing, SourceLine, StateBadge, VerificationBadge, orMissing } from "./ui";

type Rows = { verificationStatus: ProjectPageData["budgetLines"][number]["verificationStatus"] }[];

function Step({ number, title, rows, search, children }: {
  number: number;
  title: string;
  rows: Rows;
  search: SearchStatus | null;
  children: ReactNode;
}) {
  const state = stepState(rows);
  return (
    <li className="relative border-l-2 border-stone-200 pb-6 pl-5 last:pb-0">
      <span className="absolute -left-[11px] top-0 flex h-5 w-5 items-center justify-center rounded-full bg-stone-800 text-[11px] font-semibold text-white">
        {number}
      </span>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-stone-900">{title}</h2>
        <StateBadge state={state} />
      </div>
      {rows.length === 0 ? <p className="text-sm text-stone-600">{missingNote(search)}</p> : <div className="space-y-3">{children}</div>}
    </li>
  );
}

export function Timeline({ project }: { project: ProjectPageData }) {
  return (
    <ol className="ml-2.5">
      <BudgetStep project={project} />
      <TenderStep project={project} />
      <ContractStep project={project} />
      <FundingStep project={project} />
    </ol>
  );
}

// ------------------------------------------------------------------- budget

function BudgetStep({ project }: { project: ProjectPageData }) {
  const resolutions = resolveBudgets(project.budgetLines);
  return (
    <Step number={1} title={STEP_LABELS.budget} rows={project.budgetLines} search={null}>
      {resolutions.map((r) => (
        <Card key={`${r.scope}-${r.level}`} highlight>
          <p className="text-sm text-stone-600">
            {AMOUNT_SCOPE[r.scope]} · {BUDGET_LEVEL[r.level]}
          </p>
          {r.selected ? (
            <p className="text-xl font-semibold tabular-nums text-stone-900">{formatMnt(r.selected.amountMnt)}</p>
          ) : (
            <div>
              <p className="text-xl font-semibold text-stone-900">Тодорхойгүй</p>
              <p className="text-sm text-stone-600">
                Нэг өдөр гарсан шийдвэрүүдийн дүн зөрж байгаа тул аль нэгийг сонгохгүй. Энэ төсөл нийт дүнд орохгүй.
              </p>
            </div>
          )}
          <ul className="space-y-2 border-t border-stone-100 pt-2">
            {r.lines.map((line) => (
              <li key={line.id} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{BUDGET_KIND[line.kind]}</span>
                  <span className="tabular-nums">{formatMnt(line.amountMnt)}</span>
                  {r.selected?.id === line.id ? <span className="text-xs text-stone-500">(хүчин төгөлдөр)</span> : null}
                  <VerificationBadge status={line.verificationStatus} />
                </div>
                <Facts
                  rows={[
                    ["Шийдвэрийн дугаар", line.resolutionNo],
                    ["Шийдвэрийн огноо", formatDate(line.decidedAt)],
                    ["Баримт дахь бичлэг", line.originalAmountText],
                  ]}
                />
                <SourceLine document={line.sourceDocument} page={line.sourcePage} />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </Step>
  );
}

// ------------------------------------------------------------------- tender

function TenderStep({ project }: { project: ProjectPageData }) {
  const count = project.tenders.length;
  return (
    <Step number={2} title={STEP_LABELS.tender} rows={project.tenders} search={project.tenderSearchStatus}>
      {count > 1 ? (
        <p className="text-sm text-stone-700">
          Энэ төсөлд {count} тендер холбогдсон. Бүгдийг харуулав; аль нэгийг нь сонгоогүй.
        </p>
      ) : null}
      {project.tenders.map((t) => (
        <Card key={t.id}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-all font-medium">{t.tenderCode ?? t.id}</span>
            {t.tenderCode ? <span className="text-xs text-stone-500">{t.id}</span> : null}
            <VerificationBadge status={t.verificationStatus} />
          </div>
          <Facts
            rows={[
              ["Захиалагч", t.procuringEntity],
              ["Урилгын дугаар", t.invitationId],
              ["Арга", t.method],
              ["Тендерийн төсөвт өртөг", orMissing(t.budgetAmountMnt === null ? null : formatMnt(t.budgetAmountMnt))],
              ["Зарласан огноо", orMissing(formatDate(t.publishedAt))],
              ["Нээсэн огноо", orMissing(formatDate(t.openedAt))],
              ["Төлөв", TENDER_STATUS[t.status]],
              ["Төсөлтэй холбосон", t.linkNote ? `${MATCH_METHOD[t.matchMethod]}: ${t.linkNote}` : MATCH_METHOD[t.matchMethod]],
              ["Саналууд", BID_LIST_STATUS[t.bidListStatus]],
              ["Баримтад дурдсан оролцогчийн тоо", orMissing(t.reportedBidderCount === null ? null : String(t.reportedBidderCount))],
            ]}
          />
          <SourceLine document={t.sourceDocument} />
          {t.bids.length > 0 ? (
            <Bids bids={t.bids} />
          ) : (
            <p className="border-t border-stone-100 pt-2 text-sm text-stone-700">
              Ирүүлсэн саналууд: <Missing />
            </p>
          )}
        </Card>
      ))}
    </Step>
  );
}

function Bids({ bids }: { bids: ProjectPageData["tenders"][number]["bids"] }) {
  return (
    <div className="border-t border-stone-100 pt-2">
      <p className="mb-1 text-sm font-medium">Ирүүлсэн саналууд ({bids.length} мөр)</p>
      <ul className="space-y-2">
        {bids.map((b) => (
          <li key={b.id} className="text-sm">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{b.supplierName}</span>
              {b.supplierRegister ? <span className="text-xs text-stone-500">РД {b.supplierRegister}</span> : null}
              {b.isWinner ? <span className="text-xs font-semibold text-emerald-800">Шалгарсан</span> : null}
            </div>
            <div className="text-stone-700">
              {b.priceMnt === null ? "Үнэ тодорхойгүй" : formatMnt(b.priceMnt)} · {EVALUATION_STATUS[b.evaluationStatus]}
              {b.comment ? <> · {b.comment}</> : null}
            </div>
            <SourceLine document={b.sourceDocument} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ----------------------------------------------------------------- contract

function ContractStep({ project }: { project: ProjectPageData }) {
  return (
    <Step number={3} title={STEP_LABELS.contract} rows={project.contracts} search={project.contractSearchStatus}>
      {project.contracts.map((c) => (
        <Card key={c.id}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{c.supplierName}</span>
            <VerificationBadge status={c.verificationStatus} />
          </div>
          <p className="text-xl font-semibold tabular-nums">{formatMnt(c.amountMnt)}</p>
          <Facts
            rows={[
              ["Гүйцэтгэгчийн регистр", c.supplierRegister],
              ["Тендер", orMissing(c.tenderId)],
              ["Байгуулсан огноо", orMissing(formatDate(c.signedAt))],
              ["Эхлэх огноо", orMissing(formatDate(c.startDate))],
              ["Дуусах огноо", orMissing(formatDate(c.endDate))],
            ]}
          />
          <SourceLine document={c.sourceDocument} page={c.sourcePage} label="Гэрээ" />
          {c.extendedEndDate && c.amendmentSourceDocument ? (
            <div className="border-t border-stone-100 pt-2">
              <Facts rows={[["Сунгасан дуусах огноо", formatDate(c.extendedEndDate)]]} />
              <SourceLine document={c.amendmentSourceDocument} page={c.amendmentSourcePage} label="Нэмэлт өөрчлөлт" />
            </div>
          ) : null}
          {c.handedOverAt && c.handoverSourceDocument ? (
            <div className="border-t border-stone-100 pt-2">
              <Facts rows={[["Хүлээлгэн өгсөн огноо", formatDate(c.handedOverAt)]]} />
              <SourceLine document={c.handoverSourceDocument} page={c.handoverSourcePage} label="Хүлээлгэн өгсөн акт" />
            </div>
          ) : (
            <div className="border-t border-stone-100 pt-2">
              <Facts rows={[["Хүлээлгэн өгсөн акт", <Missing />]]} />
            </div>
          )}
        </Card>
      ))}
    </Step>
  );
}

// ------------------------------------------------------------------ funding

function FundingStep({ project }: { project: ProjectPageData }) {
  return (
    <Step number={4} title={STEP_LABELS.funding} rows={project.progressReports} search={project.progressSearchStatus}>
      <p className="text-xs text-stone-600">
        Хувь = тухайн жилийн хуримтлагдсан санхүүжилт / тухайн жилийн төсөв. Энэ нь ажлын биет гүйцэтгэл биш: 100% нь
        тухайн жилийн мөнгө олгогдсоныг харуулна, ажил дууссаныг биш.
      </p>
      {project.progressReports.map((r) => {
        const amounts = parseFundingNote(r.note, r.percent);
        return (
          <Card key={r.id}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-stone-600">Тайлангийн огноо: {formatDate(r.reportDate)}</span>
              <VerificationBadge status={r.verificationStatus} />
            </div>
            <Facts
              rows={[
                [
                  amounts ? `Олгосон санхүүжилт (${amounts.year} оны эхнээс)` : "Олгосон санхүүжилт",
                  amounts ? <span className="text-lg font-semibold tabular-nums">{formatMnt(amounts.paidMnt)}</span> : <Missing />,
                ],
                ["Тухайн жилийн төсөв (тайлангаар)", amounts ? <span className="tabular-nums">{formatMnt(amounts.yearBudgetMnt)}</span> : <Missing />],
                ["Тухайн жилийн төсвөөс олгосон хувь", <span className="tabular-nums">{formatPercent(r.percent)}</span>],
              ]}
            />
            {/* The note is shown as written whenever its amounts could not be read from it. */}
            {r.note && !amounts ? <p className="text-sm text-stone-700">{r.note}</p> : null}
            <SourceLine document={r.sourceDocument} page={r.sourcePage} />
          </Card>
        );
      })}
    </Step>
  );
}
