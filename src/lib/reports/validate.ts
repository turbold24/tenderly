/**
 * Validation of what the report form sends, and the two checks that keep
 * scripts out without asking a reader to log in or solve a puzzle. Pure: the
 * caller passes the clock.
 */
import { z } from "zod";
import { REPORT_FIELDS, REPORT_LIMITS } from "./form";
import { OTHER_ISSUE, getIssue } from "./issues";

export type ReportInput = { projectId: string; issue: string; text: string | null };

export type ReportError = "issue" | "text-required" | "text-long" | "invalid";

export type ParsedReport =
  | { ok: true; report: ReportInput }
  /** Looks automated: answered like a success and stored nowhere. */
  | { ok: false; reason: "bot" }
  | { ok: false; reason: ReportError };

const schema = z.object({
  projectId: z.string().min(1).max(80),
  issue: z.string().max(40),
  text: z.string(),
  openedAt: z.string(),
  trap: z.string(),
});

export function parseReport(form: FormData, now: number): ParsedReport {
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const parsed = schema.safeParse({
    projectId: field(REPORT_FIELDS.projectId),
    issue: field(REPORT_FIELDS.issue),
    text: field(REPORT_FIELDS.text),
    openedAt: field(REPORT_FIELDS.openedAt),
    trap: field(REPORT_FIELDS.trap),
  });
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { projectId, trap } = parsed.data;

  if (trap !== "") return { ok: false, reason: "bot" };
  const elapsed = now - Number(parsed.data.openedAt);
  if (parsed.data.openedAt === "" || !Number.isFinite(elapsed)) return { ok: false, reason: "invalid" };
  if (elapsed < REPORT_LIMITS.minFillMs) return { ok: false, reason: "bot" };
  if (elapsed > REPORT_LIMITS.maxFillMs) return { ok: false, reason: "invalid" };

  const issue = getIssue(parsed.data.issue);
  if (!issue) return { ok: false, reason: "issue" };

  const text = parsed.data.text.replace(/\r\n?/g, "\n").trim();
  if (text.length > REPORT_LIMITS.textChars) return { ok: false, reason: "text-long" };
  if (issue.key === OTHER_ISSUE && text.length < REPORT_LIMITS.otherMinChars) return { ok: false, reason: "text-required" };

  // The suggestion sent untouched adds nothing to the issue itself.
  return { ok: true, report: { projectId, issue: issue.key, text: text === "" || text === issue.starter ? null : text } };
}
