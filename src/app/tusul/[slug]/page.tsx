import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CARD } from "@/components/card";
import { Link } from "@/components/link";
import { Signals } from "@/components/signals";
import { SourceLink, SourceList } from "@/components/source-list";
import { ProjectSteps, ProjectTrail } from "@/components/timeline";
import { physicalMilestones } from "@/lib/data/physical-milestones";
import { getLatestImportRun, getProjectPage } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { UNKNOWN_ADMIN_UNIT } from "@/lib/labels";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getProjectPage((await params).slug);
  return { title: data ? data.project.name : "Төсөл олдсонгүй" };
}

export default async function ProjectPage({ params }: Props) {
  const data = await getProjectPage((await params).slug);
  if (!data) notFound();
  const { project, sources } = data;
  const asOf = formatDate((await getLatestImportRun())?.asOfDate);
  const milestone = physicalMilestones[project.id];
  const documents = [...sources.values()];
  if (milestone) documents.push(milestone.source);

  // The name's source: the project's own document, else its first budget line.
  const nameSource = project.sourceDocument
    ? { document: project.sourceDocument, page: null }
    : project.budgetLines[0]
      ? { document: project.budgetLines[0].sourceDocument, page: project.budgetLines[0].sourcePage }
      : null;

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <p className="m-0">
          <Link href="/tusul" block>
            Бүх төсөл рүү буцах
          </Link>
        </p>
        <h1 className="m-0 text-h1 break-words">{project.name}</h1>
        <p className="m-0 text-small text-fg-muted">
          {project.id} · Хороо: {project.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT} · {project.fiscalYear} он
        </p>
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

      <ProjectTrail project={project} />

      <ProjectSteps project={project} />

      {milestone ? (
        <section aria-labelledby="physical-milestone" className="grid gap-4">
          <h2 id="physical-milestone" className="m-0 text-h2">Биет ажлын баримт</h2>
          <div className={`${CARD} grid gap-2`}>
            <time dateTime={milestone.date} className="text-small tabular-nums text-fg-muted">{milestone.date}</time>
            <p className="m-0 text-body">{milestone.description}</p>
            <p className="m-0 text-small"><SourceLink document={milestone.source} /></p>
          </div>
        </section>
      ) : null}

      <Signals
        signals={project.signals}
        sources={sources}
        context={{ subject: { kind: "project", name: project.name, id: project.id }, asOf }}
      />

      <SourceList id="sources" title="Эх сурвалж" documents={documents} />

      <section aria-labelledby="download" className="grid gap-2">
        <h2 id="download" className="m-0 text-h2">
          Өгөгдөл татах
        </h2>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">
          Энэ хуудсанд харуулсан төсөв, тендер, гэрээ, санхүүжилт, дохио, эх сурвалжийг нэг JSON файлаар татаж авна.
          Дүн төгрөгөөр, огноо ОООО-СС-ӨӨ хэлбэрээр.
        </p>
        <p className="m-0">
          <a
            href={`/tusul/${project.slug}/data.json`}
            download
            className="inline-flex min-h-11 items-center rounded-[2px] text-link underline decoration-1 underline-offset-[3px] hover:decoration-2"
          >
            Төслийн өгөгдлийг татах (JSON)
          </a>
        </p>
      </section>
    </div>
  );
}
