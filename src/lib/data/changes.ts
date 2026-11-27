/**
 * The "what's new" list as the page shows it: the entries of getImportChanges
 * grouped by import, newest first, and inside an import by project, in the
 * order the import recorded them. Pure grouping; lib/import/changes.ts
 * decides what an entry is.
 */
import type { ChangeKind } from "@/generated/prisma/enums";
import type { ImportChangeRows } from "./queries";

export type ChangeLine = { kind: ChangeKind; ref: string | null; amountMnt: bigint | null };

export type ChangedProject = {
  id: string;
  /** The name at that import. */
  name: string;
  districtCode: string;
  /** The project's page; null when a later import removed the project. */
  slug: string | null;
  lines: ChangeLine[];
};

export type ChangeGroup = { importedAt: Date; asOfDate: Date; count: number; projects: ChangedProject[] };

export function groupChanges({ changes, projects }: ImportChangeRows): ChangeGroup[] {
  const slugs = new Map(projects.map((p) => [p.id, p.slug]));
  const groups = new Map<number, ChangeGroup & { byProject: Map<string, ChangedProject> }>();
  for (const c of changes) {
    const at = c.importedAt.getTime();
    let group = groups.get(at);
    if (!group) groups.set(at, (group = { importedAt: c.importedAt, asOfDate: c.asOfDate, count: 0, projects: [], byProject: new Map() }));
    let project = group.byProject.get(c.projectId);
    if (!project) {
      project = { id: c.projectId, name: c.projectName, districtCode: c.districtCode, slug: slugs.get(c.projectId) ?? null, lines: [] };
      group.byProject.set(c.projectId, project);
      group.projects.push(project);
    }
    project.lines.push({ kind: c.kind, ref: c.ref, amountMnt: c.amountMnt });
    group.count += 1;
  }
  return [...groups.values()]
    .sort((a, b) => b.importedAt.getTime() - a.importedAt.getTime())
    .map(({ byProject: _byProject, ...group }) => group);
}
