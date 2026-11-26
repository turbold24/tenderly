"use client";

/** The notice bar's link to what "unverified" means: the data-coverage page of the scope the reader is in. */
import { usePathname } from "next/navigation";
import { districtFromPath, scopePath } from "@/lib/districts";
import { Link } from "./link";

export function NoticeLink() {
  return <Link href={scopePath(districtFromPath(usePathname()), "/burdel")}>Дэлгэрэнгүй</Link>;
}
