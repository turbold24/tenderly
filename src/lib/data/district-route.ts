/**
 * Resolves the [slug] of a district page (/duureg/[slug]) or an aimag page
 * (/aimag/[slug]). A unit has pages only once projects are imported for it:
 * an unknown slug, a slug of the other kind, or a unit with no projects yet
 * is a 404. The capital is not a unit (its pages are the city's own), so
 * /aimag/ulaanbaatar/tusul finds nothing here.
 */
import { notFound } from "next/navigation";
import { type District, type Unit, getUnit, unitGenitive, unitLabel } from "@/lib/districts";
import { getDistrictProjectCounts } from "./queries";

export type DistrictParams = { params: Promise<{ slug: string }> };

export async function findUnit(kind: Unit["kind"], slug: string): Promise<Unit | null> {
  const unit = getUnit(slug);
  if (!unit || unit.kind !== kind || unit.slug !== slug) return null;
  return ((await getDistrictProjectCounts()).get(unit.code) ?? 0) > 0 ? unit : null;
}

export const findDistrict = (slug: string): Promise<District | null> => findUnit("district", slug);

export async function requireDistrict({ params }: DistrictParams): Promise<District> {
  return (await findDistrict((await params).slug)) ?? notFound();
}

export async function requireAimag({ params }: DistrictParams): Promise<Unit> {
  return (await findUnit("aimag", (await params).slug)) ?? notFound();
}

async function unitTitle(kind: Unit["kind"], { params }: DistrictParams, title: string | null) {
  const unit = await findUnit(kind, (await params).slug);
  if (!unit) return { title: kind === "aimag" ? "Аймаг олдсонгүй" : "Дүүрэг олдсонгүй" };
  return { title: title ? `${title} · ${unitLabel(unit)}` : `${unitGenitive(unit)} төсвийн мөр` };
}

/** The page title inside a district: "Төслүүд · Баянзүрх дүүрэг". */
export const districtTitle = (props: DistrictParams, title: string | null) => unitTitle("district", props, title);

/** The same inside an aimag: "Төслүүд · Архангай аймаг". */
export const aimagTitle = (props: DistrictParams, title: string | null) => unitTitle("aimag", props, title);
