import type { Metadata } from "next";
import { ArrowLeft, Download } from "lucide-react";
import { notFound } from "next/navigation";
import { buttonLinkClass } from "@/components/button";
import { card } from "@/components/card";
import { Link } from "@/components/link";
import { MoneyFlow, ProjectDates, ProjectKpis } from "@/components/project-overview";
import { ProjectComplaints } from "@/components/project-complaints";
import { RiskIndexCard } from "@/components/risk-index-card";
import { ShareButtons } from "@/components/share-buttons";
import { Signals } from "@/components/signals";
import { SourceFold, SourceLink } from "@/components/source-list";
import { ProjectSteps, projectTrailSteps } from "@/components/timeline";
import { physicalMilestones } from "@/lib/data/physical-milestones";
import { getLatestImportRun, getProjectPage, getRiskIndexHistory } from "@/lib/data/queries";
import { districtPath, getUnit, unitGenitive, unitLabel } from "@/lib/districts";
import { soumLabel, soumsFromName } from "@/lib/soum";
import { formatDate } from "@/lib/format";
import { UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { getPrisma } from "@/lib/prisma";
import { projectStage, suggestedIssues } from "@/lib/reports/issues";
import { reviewedReportCounts } from "@/lib/reports/store";
import { shareFacts } from "@/lib/share";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getProjectPage((await params).slug);
  if (!data) return { title: "Төсөл олдсонгүй" };
  const { project } = data;
  // What a shared link shows beside the picture (opengraph-image.tsx in this folder).
  const { description } = shareFacts(project.budgetLines, projectTrailSteps(project).map((s) => s.state));
  return {
    title: project.name,
    description,
    openGraph: { type: "article", title: project.name, description, siteName: "Tenderly", locale: "mn_MN" },
    twitter: { card: "summary_large_image", title: project.name, description },
  };
}

export default async function ProjectPage({ params }: Props) {
  const data = await getProjectPage((await params).slug);
  if (!data) notFound();
  const { project, sources } = data;
  const history = await getRiskIndexHistory(project.id);
  const asOf = formatDate((await getLatestImportRun())?.asOfDate);
  const district = getUnit(project.districtCode);
  const milestone = physicalMilestones[project.id];
  const documents = [...sources.values()];
  if (milestone) documents.push(milestone.source);

  const steps = projectTrailSteps(project);

  // What the report form offers first, from where the project stands.
  const issues = suggestedIssues({
    stage: projectStage(project),
    firedRuleIds: project.signals.filter((s) => s.status === "FIRED").map((s) => s.ruleId),
  }).map(({ key, label, starter, suggested }) => ({ key, label, starter, suggested }));
  // A deploy can be live a moment before its migration: the page then shows no counts rather than failing.
  const reportCounts = await reviewedReportCounts(getPrisma(), project.id).catch(() => []);

  // The name's source: the project's own document, else its first budget line.
  const nameSource = project.sourceDocument
    ? { document: project.sourceDocument, page: null }
    : project.budgetLines[0]
      ? { document: project.budgetLines[0].sourceDocument, page: project.budgetLines[0].sourcePage }
      : null;

  const back = district
    ? { href: districtPath(district, "/tusul"), label: `${unitGenitive(district)} төслүүд` }
    : { href: "/tusul", label: "Бүх төсөл" };

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <p className="m-0">
          <Link href={back.href} block>
            <ArrowLeft aria-hidden="true" size={16} className="mr-1 flex-none" />
            {back.label}
          </Link>
        </p>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="grid min-w-0 gap-2">
            <p className="m-0 text-small text-fg-muted">
              <span className="font-semibold text-fg tabular-nums">{project.id}</span>
              {district ? <> · {unitLabel(district)}</> : null} ·{" "}
              {district?.kind === "aimag"
                ? `Сум: ${project.adminUnit?.name ?? (soumsFromName(project.name).map(soumLabel).join(", ") || UNKNOWN_ADMIN_UNIT)}`
                : `Хороо: ${project.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT}`}{" "}
              ·{" "}
              {project.fiscalYear} он
            </p>
            <h1 className="m-0 text-h1 break-words">{project.name}</h1>
            {project.lat !== null && project.lng !== null ? (
              <p className="m-0 text-small text-fg-muted">
                Байршил: {project.lat}, {project.lng}
                {project.locationNote ? <> ({project.locationNote})</> : null}
              </p>
            ) : null}
            {nameSource ? (
              <p className="m-0 text-small">
                <SourceLink document={nameSource.document} page={nameSource.page} label="Нэрийн эх сурвалж" />
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 justify-self-start">
            {/* The words a shared link carries are the ones its preview shows (generateMetadata above). */}
            <ShareButtons title={project.name} text={shareFacts(project.budgetLines, steps.map((s) => s.state)).description} />
            {/* Everything on this page as one file: amounts in tögrög, dates as YYYY-MM-DD. */}
            <a href={`/tusul/${project.slug}/data.json`} download className={buttonLinkClass("secondary")}>
              <Download aria-hidden="true" size={16} />
              JSON татах
            </a>
          </div>
        </div>
      </div>

      <ProjectKpis project={project} steps={steps} />

      <MoneyFlow project={project} />

      <ProjectDates project={project} />

      <ProjectSteps project={project} />

      {milestone ? (
        <section aria-labelledby="physical-milestone" className="grid gap-4">
          <h2 id="physical-milestone" className="m-0 text-h2">Биет ажлын баримт</h2>
          <div className={card("grid gap-2")}>
            <time dateTime={milestone.date} className="text-small tabular-nums text-fg-muted">{milestone.date}</time>
            <p className="m-0 text-body">{milestone.description}</p>
            <p className="m-0 text-small"><SourceLink document={milestone.source} /></p>
          </div>
        </section>
      ) : null}

      {/* The index and its signals come after the facts they are computed from. */}
      <RiskIndexCard signals={project.signals} history={history} />

      <Signals
        signals={project.signals}
        sources={sources}
        context={{ subject: { kind: "project", name: project.name, id: project.id }, asOf }}
      />

      <ProjectComplaints project={project} issues={issues} reportCounts={reportCounts} />

      <SourceFold id="sources" title="Эх сурвалж" documents={documents} />
    </div>
  );
}
