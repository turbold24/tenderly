import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Signals } from "@/components/signals";
import { Timeline } from "@/components/timeline";
import { SourceLine } from "@/components/ui";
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
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/" className="text-sm text-sky-800 underline">
          ← Бүх төсөл
        </Link>
        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-stone-900">{project.name}</h1>
        <p className="text-sm text-stone-600">
          {project.id} · Хороо: {project.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT} · {project.fiscalYear} он
        </p>
        {project.lat !== null && project.lng !== null ? (
          <p className="text-sm text-stone-600">
            Байршил: {project.lat}, {project.lng}
            {project.locationNote ? <> ({project.locationNote})</> : null}
          </p>
        ) : null}
        {nameSource ? <SourceLine document={nameSource.document} page={nameSource.page} label="Нэрийн эх сурвалж" /> : null}
      </div>

      <Timeline project={project} />

      <Signals signals={project.signals} sources={sources} />
    </div>
  );
}
