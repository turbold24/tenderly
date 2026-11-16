import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/components/link";
import { Signals } from "@/components/signals";
import { SourceLink, SourceList } from "@/components/source-list";
import { ProjectSteps, ProjectTrail } from "@/components/timeline";
import { getProjectPage } from "@/lib/data/queries";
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
          <Link href="/" block>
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

      <Signals signals={project.signals} sources={sources} />

      <SourceList id="sources" title="Эх сурвалж" documents={[...sources.values()]} />
    </div>
  );
}
