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

/** What a step without rows says about the search, so missing data is never read as a finding. */
export function missingNote(search: SearchStatus | null): string {
  switch (search) {
    case "SEARCHED_NOT_FOUND":
      return "Хайсан боловч олдоогүй. Энэ нь өгөгдлийн дутагдлын тэмдэглэл, зөрчлийн нотолгоо биш.";
    case "NOT_SEARCHED":
      return "Хайлт хараахан хийгдээгүй.";
    case "FOUND":
      return "Олдсон гэж тэмдэглэсэн боловч харуулах мөр алга.";
    default:
      return "Мэдээлэл оруулаагүй.";
  }
}
