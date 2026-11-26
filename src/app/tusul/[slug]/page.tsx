import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CARD } from "@/components/card";
import { Link } from "@/components/link";
import { Signals } from "@/components/signals";
import { SourceLink, SourceList } from "@/components/source-list";
import { type ProjectNavLink, ProjectNavBar, ProjectNavCard } from "@/components/project-nav";
import { ProjectSteps, ProjectTrail, projectTrailSteps } from "@/components/timeline";
import { physicalMilestones } from "@/lib/data/physical-milestones";
import { getLatestImportRun, getProjectPage } from "@/lib/data/queries";
import { districtPath, getDistrict } from "@/lib/districts";
import { formatDate } from "@/lib/format";
import { UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";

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
  const district = getDistrict(project.districtCode);
  const milestone = physicalMilestones[project.id];
  const documents = [...sources.values()];
  if (milestone) documents.push(milestone.source);

  const steps = projectTrailSteps(project);
  const fired = project.signals.filter((s) => s.status === "FIRED");
  const firedNote = SIGNAL_CATEGORIES.flatMap((c) => {
    const count = fired.filter((s) => s.category === c).length;
    return count > 0 ? [`${STATES[c].label}: ${count}`] : [];
  });
  const links: ProjectNavLink[] = [
    { href: "#signals", label: "Дохио", note: firedNote.length > 0 ? firedNote.join(" · ") : "Илэрсэн дохио алга" },
    { href: "#sources", label: "Эх сурвалж", note: `${documents.length} баримт` },
    { href: `/tusul/${project.slug}/data.json`, label: "Өгөгдөл татах", note: "JSON файл", download: true },
  ];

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
          {district ? (
            <Link href={districtPath(district, "/tusul")} block>
              {district.name} дүүргийн төслүүд рүү буцах
            </Link>
          ) : (
            <Link href="/tusul" block>
              Бүх төсөл рүү буцах
            </Link>
          )}
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-caption font-medium text-fg-muted">
          <li className="rounded-md bg-surface-muted px-2 py-1 text-fg">{project.id}</li>
          {district ? <li className="rounded-md bg-surface-muted px-2 py-1">{district.name} дүүрэг</li> : null}
          <li className="rounded-md bg-surface-muted px-2 py-1">Хороо: {project.adminUnit?.name ?? UNKNOWN_ADMIN_UNIT}</li>
          <li className="rounded-md bg-surface-muted px-2 py-1">{project.fiscalYear} он</li>
        </ul>
        <h1 className="m-0 text-h1 break-words sm:text-[32px] sm:leading-10">{project.name}</h1>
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

      <ProjectNavBar steps={steps} links={links} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="grid min-w-0 gap-8">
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

        <ProjectNavCard steps={steps} links={links} />
      </div>
    </div>
  );
}
