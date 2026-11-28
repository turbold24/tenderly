import { describe, expect, it } from "vitest";
import { type EvidenceRows, buildEvidenceNetwork, thinlySourced } from "@/lib/data/evidence-network";

const document = (id: string, docType: EvidenceRows["documents"][number]["docType"] = "TENDER_NOTICE") => ({ id, title: `Doc ${id}`, url: `https://example.org/${id}`, publisher: "Publisher", docType });
const project = (n: number) => ({ id: `P-${n}`, slug: `p-${n}`, name: `Project ${n}` });
const fact = (documentId: string, n: number) => ({ documentId, projectId: `P-${n}` });

describe("evidence network", () => {
  const projects = Array.from({ length: 8 }, (_, i) => project(i + 1));
  const rows: EvidenceRows = {
    documents: [document("BUDGET", "BUDGET_RESOLUTION"), document("N1"), document("R1", "TENDER_RESULT"), document("SPARE"), document("LIST", "OTHER")],
    projects,
    facts: [
      // The budget annex: the source of every project, twice for the first.
      ...projects.map((_, i) => fact("BUDGET", i + 1)),
      fact("BUDGET", 1),
      fact("N1", 1),
      fact("R1", 1),
      fact("R1", 2),
      // A fact of a project outside the scope, and one that cites a document that is not there.
      fact("N1", 99),
      fact("GONE", 1),
    ],
    otherUse: ["LIST"],
  };
  const network = buildEvidenceNetwork(rows);
  const doc = (id: string) => network.documents.find((d) => d.id === `d:${id}`);
  const proj = (n: number) => network.projects.find((p) => p.id === `p:P-${n}`)!;

  it("links a document to a project once, with the number of facts", () => {
    expect(network.links).toHaveLength(11);
    expect(network.links.find((l) => l.source === "d:BUDGET" && l.target === "p:P-1")?.facts).toBe(2);
  });

  it("counts a document's facts and projects, within the scope only", () => {
    expect(doc("BUDGET")).toMatchObject({ factCount: 9, projectCount: 8 });
    expect(doc("N1")).toMatchObject({ factCount: 1, projectCount: 1 });
    expect(doc("R1")).toMatchObject({ factCount: 2, projectCount: 2 });
  });

  it("calls a document wide when more than half of the projects cite it, and its links too", () => {
    expect(network.documents.filter((d) => d.wide).map((d) => d.id)).toEqual(["d:BUDGET"]);
    expect(network.links.filter((l) => l.wide)).toHaveLength(8);
  });

  it("calls no document wide among a handful of projects", () => {
    const few = buildEvidenceNetwork({ ...rows, projects: projects.slice(0, 3) });
    expect(few.documents.some((d) => d.wide)).toBe(false);
  });

  it("marks a document nothing cites as unused, but not one a blacklist entry cites", () => {
    expect(doc("SPARE")).toMatchObject({ unused: true, factCount: 0 });
    expect(doc("LIST")).toBeUndefined();
  });

  it("leaves out, in one district, a document nothing there cites", () => {
    expect(buildEvidenceNetwork(rows, { scoped: true }).documents.map((d) => d.id)).toEqual(["d:BUDGET", "d:N1", "d:R1"]);
  });

  it("counts a project's documents, and lists those that lean on one only", () => {
    expect(proj(1)).toMatchObject({ documentCount: 3, factCount: 4 });
    expect(proj(2).documentCount).toBe(2);
    expect(thinlySourced(network).map((p) => p.id)).toEqual(["p:P-3", "p:P-4", "p:P-5", "p:P-6", "p:P-7", "p:P-8"]);
  });

  it("keeps a project that cites nothing", () => {
    const bare = buildEvidenceNetwork({ ...rows, projects: [...projects, project(9)] });
    expect(bare.projects.find((p) => p.id === "p:P-9")).toMatchObject({ documentCount: 0, factCount: 0 });
  });
});
