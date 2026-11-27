import type { Metadata } from "next";
import { RiskIndexPage } from "@/components/pages/risk-index-page";

export const metadata: Metadata = { title: "Эрсдэлийн индекс" };

export default function Page() {
  return <RiskIndexPage />;
}
