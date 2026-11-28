import type { Metadata } from "next";
import { ChangesPage } from "@/components/pages/changes-page";
import { type DistrictParams, aimagTitle, requireAimag } from "@/lib/data/district-route";
import { WHATS_NEW } from "@/lib/labels";

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return aimagTitle(props, WHATS_NEW.title);
}

export default async function Page(props: DistrictParams) {
  return <ChangesPage district={await requireAimag(props)} />;
}
