import type { Metadata } from "next";
import { ProjectsPage } from "@/components/pages/projects-page";

export const metadata: Metadata = { title: "Төслүүд" };

export default function Page() {
  return <ProjectsPage />;
}
