/**
 * The state badge of a timeline step, from the rows it shows (REJECTED rows
 * are never shown, so never passed in).
 */
import type { SearchStatus, VerificationStatus } from "@/generated/prisma/enums";

export type StepState = "verified" | "unverified" | "missing";

export const STEP_STATE_LABEL: Record<StepState, string> = {
  verified: "Баталгаажсан",
  unverified: "Баталгаажаагүй холбоос",
  missing: "Мэдээлэл дутуу",
};

/** Verified only if every shown row is VERIFIED; any UNVERIFIED row makes the step unverified. */
export function stepState(rows: { verificationStatus: VerificationStatus }[]): StepState {
  const shown = rows.filter((r) => r.verificationStatus !== "REJECTED");
  if (shown.length === 0) return "missing";
  return shown.every((r) => r.verificationStatus === "VERIFIED") ? "verified" : "unverified";
}

/** Shown for a fact or step the data does not have; never zero, never "none". */
export const MISSING = "мэдээлэл алга";

const SEARCH_NOTE: Record<SearchStatus, string> = {
  NOT_SEARCHED: "хайгаагүй",
  SEARCHED_NOT_FOUND: "хайсан, олдоогүй",
  // Import rejects FOUND without a row that is not REJECTED, so this should never show.
  FOUND: "олдсон гэж тэмдэглэсэн боловч харуулах мөр алга",
};

/** What a step without rows says about the search, so missing data is never read as a finding. */
export function missingNote(search: SearchStatus | null): string {
  if (search === null) return "Мэдээлэл алга.";
  const note = `Мэдээлэл алга: ${SEARCH_NOTE[search]}.`;
  return search === "SEARCHED_NOT_FOUND"
    ? `${note} Энэ нь өгөгдлийн дутагдлын тэмдэглэл, зөрчлийн нотолгоо биш.`
    : note;
}
