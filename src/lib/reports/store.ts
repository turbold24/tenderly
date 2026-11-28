/**
 * Reading and writing CitizenReport, the one table readers write to. Takes
 * the client as an argument so the database tests can pass their own.
 */
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { formatIsoDate } from "@/lib/dates";
import { issueLabel } from "./issues";
import { REPORT_LIMITS } from "./form";
import type { ReportInput } from "./validate";

/**
 * Who sent a report, for one day only: a keyed hash of their address and the
 * date. The address itself is never stored, tomorrow's value is unrelated to
 * today's, and without the key the hash cannot be matched to an address.
 */
export function senderDayKey(address: string, now: Date, secret: string): string {
  return createHmac("sha256", secret).update(`${formatIsoDate(now)}\n${address}`).digest("hex").slice(0, 32);
}

export type SaveResult = "saved" | "duplicate" | "limit" | "no-project";

/**
 * Stores a report unless the project does not exist, the sender already sent
 * this issue for this project today, or they have reached the day's limit.
 */
export async function saveReport(prisma: PrismaClient, report: ReportInput, senderDay: string): Promise<SaveResult> {
  const project = await prisma.project.findUnique({ where: { id: report.projectId }, select: { id: true } });
  if (!project) return "no-project";

  const today = await prisma.citizenReport.findMany({ where: { senderDay }, select: { projectId: true, issue: true } });
  if (today.some((r) => r.projectId === report.projectId && r.issue === report.issue)) return "duplicate";
  if (today.length >= REPORT_LIMITS.perSenderPerDay) return "limit";

  await prisma.citizenReport.create({ data: { ...report, senderDay } });
  return "saved";
}

export type ReportCount = { issue: string; label: string; count: number };

/** Per issue, how many reviewed reports a project has; the most reported first. */
export async function reviewedReportCounts(prisma: PrismaClient, projectId: string): Promise<ReportCount[]> {
  const groups = await prisma.citizenReport.groupBy({
    by: ["issue"],
    where: { projectId, status: "REVIEWED" },
    _count: { _all: true },
  });
  return groups
    .map((g) => ({ issue: g.issue, label: issueLabel(g.issue), count: g._count._all }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "mn"));
}
