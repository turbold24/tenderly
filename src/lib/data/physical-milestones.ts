import type { SourceDocumentData } from "./queries";

type PhysicalMilestone = {
  date: string;
  description: string;
  source: SourceDocumentData;
};

// Documented events keyed by the project IDs used in the budget and financing data.
export const physicalMilestones: Partial<Record<string, PhysicalMilestone>> = {
  "BZD-2026-060": {
    date: "2025-08-01",
    description: "Хонхор тосгон дахь 64 дүгээр цэцэрлэгийн өргөтгөлийн барилгын нээлт болсон тухай iSee.mn мэдээлсэн.",
    source: {
      id: "kindergarten-64-extension-opening",
      url: "https://isee.mn/n/81137",
      publisher: "iSee.mn",
      title: "64 дүгээр цэцэрлэгийн өргөтгөлийн нээлтийн мэдээ",
      docType: "OTHER",
      publishedAt: new Date("2025-08-01"),
      retrievedAt: new Date("2026-11-24"),
      archiveUrl: null,
      note: null,
      filePath: null,
      sha256: null,
    },
  },
};
