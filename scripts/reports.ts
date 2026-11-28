/**
 * pnpm run reports                 the reports waiting for review
 * pnpm run reports all             every report, with its status
 * pnpm run reports accept 3 5 8    count these on their project pages
 * pnpm run reports reject 4        keep these off the pages
 *
 * The team's review of what readers sent through the form on a project page
 * (src/lib/reports). A report's text is read here and nowhere else: the site
 * only ever shows, per issue, how many accepted reports a project has.
 *
 * Works on the database in DATABASE_URL, and says which one that is.
 */
import "dotenv/config";
import type { CitizenReportStatus } from "../src/generated/prisma/enums";
import { createPrismaClient } from "../src/lib/db";
import { issueLabel } from "../src/lib/reports/issues";

const [command = "new", ...rest] = process.argv.slice(2);
const DECISIONS: Record<string, CitizenReportStatus> = { accept: "REVIEWED", reject: "REJECTED" };

function usage(): never {
  console.error("Usage: pnpm run reports [new | all | accept <id…> | reject <id…>]");
  process.exit(1);
}

if (!["new", "all", "accept", "reject"].includes(command)) usage();

const prisma = createPrismaClient();
try {
  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}\n`);

  const decision = DECISIONS[command];
  if (decision) {
    const ids = rest.map(Number);
    if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id <= 0)) usage();
    const found = await prisma.citizenReport.findMany({ where: { id: { in: ids } }, select: { id: true } });
    const missing = ids.filter((id) => !found.some((r) => r.id === id));
    if (missing.length > 0) {
      console.error(`No report with id ${missing.join(", ")}. Nothing was changed.`);
      process.exitCode = 1;
    } else {
      await prisma.citizenReport.updateMany({ where: { id: { in: ids } }, data: { status: decision } });
      console.log(`${ids.length} report(s) → ${decision}`);
    }
  } else {
    const reports = await prisma.citizenReport.findMany({
      where: command === "all" ? {} : { status: "NEW" },
      orderBy: { id: "asc" },
    });
    // A project a later import removed keeps its reports; they are marked.
    const projects = await prisma.project.findMany({
      where: { id: { in: [...new Set(reports.map((r) => r.projectId))] } },
      select: { id: true, name: true },
    });
    const names = new Map(projects.map((p) => [p.id, p.name]));
    for (const r of reports) {
      console.log(`#${r.id}  ${r.status}  ${r.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC`);
      console.log(`    ${r.projectId}  ${names.get(r.projectId) ?? "(project no longer in the data)"}`);
      console.log(`    ${issueLabel(r.issue)}`);
      if (r.text) console.log(`    “${r.text.replaceAll("\n", "\n     ")}”`);
      console.log("");
    }
    console.log(reports.length === 0 ? "Nothing to review." : `${reports.length} report(s).`);
  }
} finally {
  await prisma.$disconnect();
}
