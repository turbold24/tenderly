import type { Metadata } from "next";
import { SuppliersPage } from "@/components/pages/suppliers-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, "Нийлүүлэгчид");
}

export default async function Page(props: DistrictParams) {
  return <SuppliersPage district={await requireDistrict(props)} />;
}
