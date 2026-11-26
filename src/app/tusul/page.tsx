import type { Metadata } from "next";
import { ProjectList } from "@/components/project-list";
import { projectListItems } from "@/lib/data/project-items";
import { getProjectList } from "@/lib/data/queries";

export const metadata: Metadata = { title: "Төслүүд" };

export default async function ProjectsPage() {
  const { items, khorooOptions } = projectListItems(await getProjectList());
  return <ProjectList items={items} khoroos={khorooOptions} />;
}
