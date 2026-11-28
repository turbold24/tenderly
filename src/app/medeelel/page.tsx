import type { Metadata } from "next";
import { ReportsPage } from "@/components/pages/reports-page";
import { REPORTS } from "@/lib/labels";

export const metadata: Metadata = { title: REPORTS.page.title };

export default function Page() {
  return <ReportsPage />;
}
