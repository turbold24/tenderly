import type { Metadata } from "next";
import { ProjectsPage } from "@/components/pages/projects-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, "Төслүүд");
}

export default async function Page(props: DistrictParams) {
  return <ProjectsPage district={await requireDistrict(props)} />;
}
