import type { Metadata } from "next";
import { OverviewPage } from "@/components/pages/overview-page";
import { type DistrictParams, aimagTitle, requireAimag } from "@/lib/data/district-route";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return aimagTitle(props, null);
}

export default async function Page(props: DistrictParams) {
  return <OverviewPage district={await requireAimag(props)} />;
}
