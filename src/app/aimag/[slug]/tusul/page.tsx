import type { Metadata } from "next";
import { ProjectsPage } from "@/components/pages/projects-page";
import { type DistrictParams, aimagTitle, requireAimag } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return aimagTitle(props, "Төслүүд");
}

export default async function Page(props: DistrictParams) {
  return <ProjectsPage district={await requireAimag(props)} />;
}
