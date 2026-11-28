import type { Metadata } from "next";
import { GapsPage } from "@/components/pages/gaps-page";
import { type DistrictParams, aimagTitle, requireAimag } from "@/lib/data/district-route";
import { GAPS } from "@/lib/labels";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return aimagTitle(props, GAPS.title);
}

export default async function Page(props: DistrictParams) {
  return <GapsPage district={await requireAimag(props)} />;
}
