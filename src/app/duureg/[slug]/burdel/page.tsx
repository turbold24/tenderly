import type { Metadata } from "next";
import { CoveragePage } from "@/components/pages/coverage-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, "Өгөгдлийн бүрдэл");
}

export default async function Page(props: DistrictParams) {
  return <CoveragePage district={await requireDistrict(props)} />;
}
