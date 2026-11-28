import type { Metadata } from "next";
import { CoveragePage } from "@/components/pages/coverage-page";
import { type DistrictParams, aimagTitle, requireAimag } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return aimagTitle(props, "Өгөгдлийн бүрдэл");
}

export default async function Page(props: DistrictParams) {
  return <CoveragePage district={await requireAimag(props)} />;
}
