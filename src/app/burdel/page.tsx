import type { Metadata } from "next";
import { CoveragePage } from "@/components/pages/coverage-page";

export const metadata: Metadata = { title: "Өгөгдлийн бүрдэл" };

export default function Page() {
  return <CoveragePage />;
}
