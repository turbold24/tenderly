import type { Metadata } from "next";
import { GapsPage } from "@/components/pages/gaps-page";
import { GAPS } from "@/lib/labels";

export const metadata: Metadata = { title: GAPS.title };

export default function Page() {
  return <GapsPage />;
}
