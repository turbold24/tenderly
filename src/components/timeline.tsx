/**
 * The four step cards of a project page, two abreast on wide screens, and
 * the money-trail stepper above them. Every fact shows its verification status and source; a step without
 * rows shows why it is empty.
 */
import type { ReactNode } from "react";
import { resolveBudgets } from "@/lib/budget/effective";
import type { ProjectPageData, SourceDocumentData } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { parseFundingNote } from "@/lib/funding";
import {
  AMOUNT_SCOPE,
  BID_LIST_STATUS,
  BUDGET_KIND,
  BUDGET_LEVEL,
  GAPS,
  MATCH_METHOD,
  MISSING,
  REGISTER_BY_NAME_SHORT,
  STEP_LABELS,
  TENDER_STATUS,
} from "@/lib/labels";
import { STEPS, type StepKey, stepState } from "@/lib/steps";
import { submitFormHref } from "@/lib/submit";
import { supplierIdentity } from "@/lib/suppliers";
import { Amount, Count } from "./amount";
import { BidTable } from "./bid-table";
import { FinancingBar } from "./financing-bar";
import { Link } from "./link";
import { MoneyTrailStepper, type TrailStep } from "./money-trail-stepper";
import { SourceLink } from "./source-list";
import { BlockTitle, Facts, FactsFoot, StepCard } from "./step-card";

/** A fact the data does not have: said in words, never zero or blank. */
function orMissing(value: ReactNode): ReactNode {
  return value === null || value === undefined || value === "" ? (
    <span className="font-medium text-fg-muted">{MISSING}</span>
  ) : (
    value
  );
}

function rowsOf(project: ProjectPageData, key: StepKey) {
  return {
    budget: { count: project.budgetLines.length, search: null },
    tender: { count: project.tenders.length, search: project.tenderSearchStatus },
    contract: { count: project.contracts.length, search: project.contractSearchStatus },
    funding: { count: project.progressReports.length, search: project.progressSearchStatus },
  }[key];
}

function Fact({ label, amount }: { label: string; amount: bigint }) {
  return (
    <>
      {label} <Amount value={amount} size="sm" />
    </>
  );
}

/** One fact per step with data, when the data gives exactly one figure for it. */
function trailFact(project: ProjectPageData, key: StepKey): ReactNode {
  switch (key) {
    case "budget": {
      const total = resolveBudgets(project.budgetLines).filter((r) => r.scope === "TOTAL_COST");
      return total.length === 1 && total[0]!.selected ? (
        <Fact label={AMOUNT_SCOPE.TOTAL_COST} amount={total[0]!.selected.amountMnt} />
      ) : null;
    }
    case "tender": {
      const winners = project.tenders.flatMap((t) => t.bids).filter((b) => b.isWinner);
      return winners.length === 1 && winners[0]!.priceMnt !== null ? (
        <Fact label="Шалгарсан үнэ" amount={winners[0]!.priceMnt} />
      ) : null;
    }
    case "contract":
      return project.contracts.length === 1 ? <Fact label="Гэрээний дүн" amount={project.contracts[0]!.amountMnt} /> : null;
    case "funding": {
      const latest = project.progressReports[0];
      const amounts = latest ? parseFundingNote(latest.note, latest.percent) : null;
      return amounts ? <Fact label="Төлсөн" amount={amounts.paidMnt} /> : null;
    }
  }
}

/** The four steps as the stepper and the page's own navigation show them. */
export function projectTrailSteps(project: ProjectPageData): TrailStep[] {
  return STEPS.map((s) => {
    const { count, search } = rowsOf(project, s.key);
    return { label: STEP_LABELS[s.key], anchor: s.anchor, state: stepState(count, search), fact: trailFact(project, s.key) };
  });
}

export function ProjectSteps({ project }: { project: ProjectPageData }) {
  const content: Record<StepKey, ReactNode> = {
    budget: <BudgetStep project={project} />,
    tender: <TenderStep project={project} />,
    contract: <ContractStep project={project} />,
    funding: <FundingStep project={project} />,
  };
  return (
    <section aria-labelledby="steps-title" className="grid gap-5">
      <div className="grid gap-0.5">
        <h2 id="steps-title" className="m-0 text-h2">
          Мөнгөний мөр
        </h2>
        <p className="m-0 text-small text-fg-muted">Шат бүрийн баримт, баталгаажилт, эх сурвалж.</p>
      </div>
      <MoneyTrailStepper steps={projectTrailSteps(project)} />
      {/* Two columns from 1024px; a card is as tall as its own facts. */}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {STEPS.map((s) => {
          const { count, search } = rowsOf(project, s.key);
          // The budget step has no search status, so the gap queue does not list it; no link here either.
          const submitHref = s.key === "budget" ? null : submitFormHref({ projectId: project.id, item: GAPS.items[s.key] });
          return (
            <StepCard
              key={s.key}
              number={s.number}
              title={STEP_LABELS[s.key]}
              anchor={s.anchor}
              state={stepState(count, search)}
              submitHref={submitHref}
            >
              {content[s.key]}
            </StepCard>
          );
        })}
      </div>
    </section>
  );
}

/** Blocks inside a step card, one per row, separated by a rule. */
function Blocks({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 [&>*+*]:border-t [&>*+*]:border-line [&>*+*]:pt-6">{children}</div>;
}

function Block({ children }: { children: ReactNode }) {
  return <div className="grid gap-3">{children}</div>;
}

/** A sentence-long fact value: regular weight, so it reads as text rather than a figure. */
function Prose({ children }: { children: ReactNode }) {
  return <span className="font-normal">{children}</span>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="m-0 text-small text-fg-muted">{children}</p>;
}

// ------------------------------------------------------------------- budget

function BudgetStep({ project }: { project: ProjectPageData }) {
  return (
    <Blocks>
      {resolveBudgets(project.budgetLines).map((r) => (
        <Block key={`${r.scope}-${r.level}`}>
          <BlockTitle aside={<Amount value={r.selected?.amountMnt ?? null} size="lg" />}>
            {AMOUNT_SCOPE[r.scope]} · {BUDGET_LEVEL[r.level]}
          </BlockTitle>
          {r.selected ? null : (
            <Note>
              Нэг өдөр гарсан шийдвэрүүдийн дүн зөрж байгаа тул аль нэгийг сонгохгүй. Энэ төсөл нийт дүнд орохгүй.
            </Note>
          )}
          {r.lines.map((line) => (
            <div key={line.id} className="grid gap-3 rounded-md border border-line p-4">
              <Facts
                rows={[
                  [
                    r.selected?.id === line.id ? `${BUDGET_KIND[line.kind]} (хүчин төгөлдөр)` : BUDGET_KIND[line.kind],
                    <Amount value={line.amountMnt} />,
                  ],
                  ["Шийдвэрийн дугаар", line.resolutionNo],
                  ["Шийдвэрийн огноо", formatDate(line.decidedAt)],
                  ["Баримт дахь бичлэг", line.originalAmountText ? <Prose>{line.originalAmountText}</Prose> : null],
                ]}
              />
              <FactsFoot status={line.verificationStatus}>
                <SourceLink document={line.sourceDocument} page={line.sourcePage} />
              </FactsFoot>
            </div>
          ))}
        </Block>
      ))}
    </Blocks>
  );
}

// ------------------------------------------------------------------- tender

function TenderStep({ project }: { project: ProjectPageData }) {
  const count = project.tenders.length;
  return (
    <Blocks>
      {count > 1 ? <Note>Энэ төсөлд {count} тендер холбогдсон. Бүгдийг харуулав; аль нэгийг нь сонгоогүй.</Note> : null}
      {project.tenders.map((t) => (
        <Block key={t.id}>
          <BlockTitle aside={t.tenderCode ? <span className="text-small text-fg-muted">{t.id}</span> : null}>
            <span className="break-all">{t.tenderCode ?? t.id}</span>
          </BlockTitle>
          <Facts
            rows={[
              ["Захиалагч", t.procuringEntity],
              ["Урилгын дугаар", t.invitationId],
              ["Арга", t.method],
              ["Төсөвт өртөг", <Amount value={t.budgetAmountMnt} />],
              ["Зарласан огноо", orMissing(formatDate(t.publishedAt))],
              ["Нээсэн огноо", orMissing(formatDate(t.openedAt))],
              ["Төлөв", TENDER_STATUS[t.status]],
              ["Төсөлтэй холбосон", t.linkNote ? <Prose>{`${MATCH_METHOD[t.matchMethod]}: ${t.linkNote}`}</Prose> : MATCH_METHOD[t.matchMethod]],
              ["Саналууд", BID_LIST_STATUS[t.bidListStatus]],
              ["Баримтад дурдсан оролцогчийн тоо", orMissing(t.reportedBidderCount === null ? null : <Count value={t.reportedBidderCount} />)],
            ]}
          />
          <FactsFoot status={t.verificationStatus}>
            <SourceLink document={t.sourceDocument} />
          </FactsFoot>
          {t.bids.length > 0 ? (
            <div className="grid gap-2">
              <BidTable bids={t.bids} />
              <p className="m-0 text-small">
                <SourceLinks documents={t.bids.map((b) => b.sourceDocument)} />
              </p>
            </div>
          ) : (
            <Facts rows={[["Ирүүлсэн саналууд", orMissing(null)]]} />
          )}
        </Block>
      ))}
    </Blocks>
  );
}

/** One "Эх сурвалж" line for several rows that may share documents. */
function SourceLinks({ documents }: { documents: SourceDocumentData[] }) {
  const unique = [...new Map(documents.map((d) => [d.id, d])).values()];
  return unique.map((d, i) => (
    <span key={d.id}>
      {i > 0 ? "; " : null}
      <SourceLink document={d} />
    </span>
  ));
}

// ----------------------------------------------------------------- contract

function ContractStep({ project }: { project: ProjectPageData }) {
  return (
    <Blocks>
      {project.contracts.map((c) => {
        const extended = c.extendedEndDate && c.amendmentSourceDocument;
        const handedOver = c.handedOverAt && c.handoverSourceDocument;
        return (
          <Block key={c.id}>
            <BlockTitle>
              <Link href={`/niiluulegch/${supplierIdentity(c).slug}`}>{c.supplierName}</Link>
            </BlockTitle>
            <Facts
              rows={[
                ["Гэрээний дүн", <Amount value={c.amountMnt} />],
                [
                  "Гүйцэтгэгчийн регистр",
                  c.supplierRegister && c.registerSourceDocument ? (
                    <>
                      {c.supplierRegister}{" "}
                      {/* The registry record itself is in the page's source list. */}
                      <span className="font-normal text-fg-muted">({REGISTER_BY_NAME_SHORT})</span>
                    </>
                  ) : (
                    c.supplierRegister
                  ),
                ],
                ["Тендер", orMissing(c.tenderId)],
                ["Байгуулсан огноо", orMissing(formatDate(c.signedAt))],
                ["Эхлэх огноо", orMissing(formatDate(c.startDate))],
                ["Дуусах огноо", orMissing(formatDate(c.endDate))],
                ["Сунгасан дуусах огноо", extended ? formatDate(c.extendedEndDate) : null],
                handedOver
                  ? ["Хүлээлгэн өгсөн огноо", formatDate(c.handedOverAt)]
                  : ["Хүлээлгэн өгсөн акт", orMissing(null)],
              ]}
            />
            <FactsFoot status={c.verificationStatus}>
              <div className="grid gap-1 sm:justify-items-end">
                <SourceLink document={c.sourceDocument} page={c.sourcePage} label="Гэрээ" />
                {extended ? (
                  <SourceLink document={c.amendmentSourceDocument!} page={c.amendmentSourcePage} label="Нэмэлт өөрчлөлт" />
                ) : null}
                {handedOver ? (
                  <SourceLink document={c.handoverSourceDocument!} page={c.handoverSourcePage} label="Хүлээлгэн өгсөн акт" />
                ) : null}
              </div>
            </FactsFoot>
          </Block>
        );
      })}
    </Blocks>
  );
}

// ------------------------------------------------------------------ funding

function FundingStep({ project }: { project: ProjectPageData }) {
  return (
    <Blocks>
      {project.progressReports.map((r) => {
        const amounts = parseFundingNote(r.note, r.percent);
        return (
          <Block key={r.id}>
            <FinancingBar
              id={`funding-${r.id}`}
              yearBudget={amounts?.yearBudgetMnt ?? null}
              paid={amounts?.paidMnt ?? null}
              reportDate={r.reportDate}
            />
            {/* The note is shown as written whenever its amounts could not be read from it. */}
            {r.note && !amounts ? <Note>{r.note}</Note> : null}
            <FactsFoot status={r.verificationStatus}>
              <SourceLink document={r.sourceDocument} page={r.sourcePage} />
            </FactsFoot>
          </Block>
        );
      })}
    </Blocks>
  );
}
