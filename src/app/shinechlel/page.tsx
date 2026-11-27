import type { Metadata } from "next";
import { ChangesPage } from "@/components/pages/changes-page";
import { WHATS_NEW } from "@/lib/labels";

export const metadata: Metadata = { title: WHATS_NEW.title };

export default function Page() {
  return <ChangesPage />;
}
