/**
 * Resolves the [slug] of a district page. A district has pages only once
 * projects are imported for it; an unknown slug, or a district with no
 * projects yet, is a 404.
 */
import { notFound } from "next/navigation";
import { type District, getDistrict } from "@/lib/districts";
import { getDistrictProjectCounts } from "./queries";

export type DistrictParams = { params: Promise<{ slug: string }> };

export async function findDistrict(slug: string): Promise<District | null> {
  const district = getDistrict(slug);
  if (!district || district.slug !== slug) return null;
  return ((await getDistrictProjectCounts()).get(district.code) ?? 0) > 0 ? district : null;
}

export async function requireDistrict({ params }: DistrictParams): Promise<District> {
  return (await findDistrict((await params).slug)) ?? notFound();
}

/** The page title inside a district: "Төслүүд · Баянзүрх дүүрэг". */
export async function districtTitle({ params }: DistrictParams, title: string | null) {
  const district = await findDistrict((await params).slug);
  if (!district) return { title: "Дүүрэг олдсонгүй" };
  return { title: title ? `${title} · ${district.name} дүүрэг` : `${district.name} дүүргийн төсвийн мөр` };
}
