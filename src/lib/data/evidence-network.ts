/**
 * The evidence network: the source documents and the projects whose recorded
 * facts cite them, as the nodes and links of a graph (components/
 * evidence-network.tsx draws it). Pure.
 *
 * A fact is one row that names a source: the project itself, a budget line, a
 * tender, a bid, a contract (and its register number, amendment and handover,
 * each of which may cite its own document), a progress report or a complaint.
 * A tender, a bid and a contract count for their project: the graph has one
 * node per project, as the bidding network does.
 *
 * It answers two questions of an audit: which documents much of the data
 * leans on, and which projects lean on one document only. REJECTED rows are
 * left out before this is called, as everywhere. The organizer's invitation
 * lists cite no document and are not part of it.
 */
import type { DocType } from "@/generated/prisma/enums";

export type EvidenceRows = {
  documents: { id: string; title: string; url: string; publisher: string; docType: DocType }[];
  projects: { id: string; slug: string; name: string }[];
  /** One per fact: the document it cites and the project it belongs to. */
  facts: { documentId: string; projectId: string }[];
  /** Documents cited by a row that is not one of these projects': a blacklist entry, or a project outside the scope. */
  otherUse: string[];
};

export type EvidenceDocument = {
  id: string;
  kind: "document";
  title: string;
  url: string;
  publisher: string;
  docType: DocType;
  /** Facts that cite it, and the projects those belong to. */
  factCount: number;
  projectCount: number;
  /** True when more than half of the projects cite it: its links would cover the picture, so they are drawn on request only. */
  wide: boolean;
  /** True when nothing cites it at all. */
  unused: boolean;
};

export type EvidenceProject = {
  id: string;
  kind: "project";
  slug: string;
  name: string;
  /** Documents its facts cite. */
  documentCount: number;
  factCount: number;
};

export type EvidenceLink = {
  source: string;
  target: string;
  /** Facts of the project that cite the document. */
  facts: number;
  /** A link of a wide document. */
  wide: boolean;
};

export type EvidenceNetwork = { documents: EvidenceDocument[]; projects: EvidenceProject[]; links: EvidenceLink[] };

/** Fewer projects than this and no document is called wide: one that backs three of five is not a hub. */
const WIDE_FROM = 8;

/**
 * `scoped`: the rows are one district's. A document nothing in the district
 * cites is then left out: it may well be cited elsewhere. City-wide, such a
 * document is kept and marked unused.
 */
export function buildEvidenceNetwork(rows: EvidenceRows, { scoped = false }: { scoped?: boolean } = {}): EvidenceNetwork {
  const projectIds = new Set(rows.projects.map((p) => p.id));
  const documentIds = new Set(rows.documents.map((d) => d.id));
  const links = new Map<string, EvidenceLink>();
  const factsOfDocument = new Map<string, number>();
  const factsOfProject = new Map<string, number>();
  for (const f of rows.facts) {
    if (!projectIds.has(f.projectId) || !documentIds.has(f.documentId)) continue;
    factsOfDocument.set(f.documentId, (factsOfDocument.get(f.documentId) ?? 0) + 1);
    factsOfProject.set(f.projectId, (factsOfProject.get(f.projectId) ?? 0) + 1);
    const key = `${f.documentId}|${f.projectId}`;
    const found = links.get(key);
    if (found) found.facts += 1;
    else links.set(key, { source: `d:${f.documentId}`, target: `p:${f.projectId}`, facts: 1, wide: false });
  }

  const projectsOf = new Map<string, number>();
  const documentsOf = new Map<string, number>();
  for (const l of links.values()) {
    projectsOf.set(l.source, (projectsOf.get(l.source) ?? 0) + 1);
    documentsOf.set(l.target, (documentsOf.get(l.target) ?? 0) + 1);
  }

  const otherUse = new Set(rows.otherUse);
  const documents = rows.documents.flatMap((d): EvidenceDocument[] => {
    const id = `d:${d.id}`;
    const factCount = factsOfDocument.get(d.id) ?? 0;
    if (factCount === 0 && (scoped || otherUse.has(d.id))) return [];
    const projectCount = projectsOf.get(id) ?? 0;
    return [{ id, kind: "document", title: d.title, url: d.url, publisher: d.publisher, docType: d.docType, factCount, projectCount, wide: rows.projects.length >= WIDE_FROM && projectCount > rows.projects.length / 2, unused: factCount === 0 }];
  });
  const wide = new Set(documents.filter((d) => d.wide).map((d) => d.id));
  for (const l of links.values()) l.wide = wide.has(l.source);

  const projects = rows.projects.map((p): EvidenceProject => {
    const id = `p:${p.id}`;
    return { id, kind: "project", slug: p.slug, name: p.name, documentCount: documentsOf.get(id) ?? 0, factCount: factsOfProject.get(p.id) ?? 0 };
  });
  return { documents, projects, links: [...links.values()] };
}

/** The projects whose facts cite one document only, or none: the weakest entries. */
export function thinlySourced(network: EvidenceNetwork): EvidenceProject[] {
  return network.projects.filter((p) => p.documentCount <= 1);
}
