/**
 * Who took part in which tender, from the bulk invitation lists the hackathon
 * organizer supplied (tender.gov.mn exports, one row per invitation). Pure: the
 * parsing here is run by scripts/organizer.ts, which writes the result to
 * data/organizer/participation.json; the pages read that file.
 *
 * This is not curated data. A row has no source document of its own and names
 * no company: it lists register numbers. It feeds the network graphs only, and
 * never a signal, a total or a list. The pages say where it comes from.
 *
 * Kept: invitations of the nine district procurement offices that list at
 * least one participant. Only seven-digit register numbers are kept, which are
 * those of legal entities; a citizen's register (two letters, eight digits) or
 * a foreign number is counted in `others` and otherwise dropped.
 */
import { DISTRICTS } from "@/lib/districts";

export type OrganizerInvitation = {
  /** The invitation number, "БЗДХААА/20250101087/06/01": tender code / package / announcement. */
  id: string;
  code: string;
  /** The package's name, or the tender's when the package has none. */
  name: string;
  /** District code of the procuring office (lib/districts.ts). */
  district: string;
  year: number | null;
  /** Register numbers. Every winner is also a participant. */
  winners: string[];
  participants: string[];
  /** Participants left out: not a legal entity's register number. */
  others: number;
};

const OFFICE = /^(.+?) дүүргийн худалдан авах ажиллагааны алба$/;
const LEGAL_ENTITY = /^\d{7}$/;
const DISTRICT_BY_NAME = new Map(DISTRICTS.map((d) => [d.name, d.code]));

const registers = (cell: string | undefined) => [...new Set((cell ?? "").split(/[;,\s]+/).filter((part) => part !== ""))];

/** The invitations worth keeping, from the rows of the organizer's CSV files (header names as keys). Sorted by id. */
export function parseInvitationRows(rows: Record<string, string>[]): OrganizerInvitation[] {
  const byId = new Map<string, OrganizerInvitation>();
  for (const row of rows) {
    const id = row["Урилгын дугаар"]?.trim();
    const office = OFFICE.exec(row["Захиалагч"]?.trim() ?? "")?.[1];
    const district = office ? DISTRICT_BY_NAME.get(office) : undefined;
    if (!id || !district || byId.has(id)) continue;
    const winners = registers(row["Ялагчийн регистр"]);
    const all = [...new Set([...registers(row["Оролцогчдын регистр"]), ...winners])];
    const participants = all.filter((register) => LEGAL_ENTITY.test(register));
    if (participants.length === 0) continue;
    const year = Number(row["Тендерийн он"]);
    byId.set(id, {
      id,
      code: row["Тендерийн код"]?.trim() || id,
      name: (row["Багцын нэр"]?.trim() || row["Тендерийн нэр"]?.trim() || id).replace(/\s+/g, " "),
      district,
      year: Number.isInteger(year) && year > 0 ? year : null,
      winners: winners.filter((register) => LEGAL_ENTITY.test(register)),
      participants,
      others: all.length - participants.length,
    });
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The invitation number a tender row's notes record ("Урилгын дугаар: БЗДХААА/20260101023/03/01."), if any. */
export function invitationOf(notes: string | null | undefined): string | null {
  const found = /Урилгын дугаар:\s*([^\s,;]+)/.exec(notes ?? "")?.[1];
  return found ? found.replace(/[.)]+$/, "") : null;
}
