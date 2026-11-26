import type { Metadata } from "next";
import { KhorooMapPage } from "@/components/pages/khoroo-map-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, "Хорооны газрын зураг");
}

export default async function Page(props: DistrictParams) {
  return <KhorooMapPage district={await requireDistrict(props)} />;
}
