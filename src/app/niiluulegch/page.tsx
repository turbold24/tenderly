import type { Metadata } from "next";
import { SuppliersPage } from "@/components/pages/suppliers-page";

export const metadata: Metadata = { title: "Нийлүүлэгчид" };

export default function Page() {
  return <SuppliersPage />;
}
