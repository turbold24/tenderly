/**
 * The report form's field names and limits, shared by the form in the
 * browser (components/report-form.tsx) and the check on the server (validate.ts).
 */
export const REPORT_LIMITS = {
  /** The reader's own words. */
  textChars: 1000,
  /** "Бусад" says nothing by itself, so it needs at least this much. */
  otherMinChars: 10,
  /** A person cannot open the form, pick an issue and send it faster than this. */
  minFillMs: 3_000,
  /** A form left open longer than this is sent again from a fresh page. */
  maxFillMs: 24 * 60 * 60 * 1000,
  /** Reports from one sender in one day. */
  perSenderPerDay: 5,
} as const;

/** Field names of the form (components/report-form.tsx). */
export const REPORT_FIELDS = {
  projectId: "projectId",
  issue: "issue",
  text: "text",
  /** When the form appeared in the browser, in ms; set by script. */
  openedAt: "openedAt",
  /** Hidden from people; a script that fills every field gives itself away. */
  trap: "website",
} as const;
