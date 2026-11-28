import { ProjectList } from "@/components/project-list";
import { projectListItems } from "@/lib/data/project-items";
import { getDistrictProjectCounts, getProjectList, scopeOf } from "@/lib/data/queries";
import { DISTRICTS, type District, scopeLabel } from "@/lib/districts";

/** The project list of one district (filtered by khoroo), of one aimag (filtered by soum) or of the whole city (filtered by district). */
export async function ProjectsPage({ district }: { district?: District }) {
  const { items, khorooOptions } = projectListItems(await getProjectList(scopeOf(district)));
  const counts = district ? null : await getDistrictProjectCounts();
  return (
    <ProjectList
      items={items}
      khoroos={khorooOptions}
      scope={scopeLabel(district)}
      subUnit={district?.kind === "aimag" ? "soum" : "khoroo"}
      districts={counts ? DISTRICTS.map((d) => ({ code: d.code, name: d.name, disabled: !counts.has(d.code) })) : undefined}
    />
  );
}
