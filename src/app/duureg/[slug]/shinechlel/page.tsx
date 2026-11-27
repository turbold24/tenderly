import type { Metadata } from "next";
import { ChangesPage } from "@/components/pages/changes-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";
import { WHATS_NEW } from "@/lib/labels";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, WHATS_NEW.title);
}

export default async function Page(props: DistrictParams) {
  return <ChangesPage district={await requireDistrict(props)} />;
}
