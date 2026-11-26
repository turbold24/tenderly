import type { Metadata } from "next";
import { OverviewPage } from "@/components/pages/overview-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, null);
}

export default async function Page(props: DistrictParams) {
  return <OverviewPage district={await requireDistrict(props)} />;
}
