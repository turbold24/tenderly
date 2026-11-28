"use server";

/**
 * The report form's server action: the one place the site writes something a
 * reader sent. Checks the form (validate.ts), caps what one sender can send
 * in a day and stores the report as NEW (store.ts). Nothing is shown from it
 * until the team has reviewed it (`pnpm run reports`).
 */
import { headers } from "next/headers";
import { getPrisma } from "@/lib/prisma";
import { saveReport, senderDayKey } from "./store";
import { type ReportError, parseReport } from "./validate";

export type ReportFormState = { status: "idle" | "sent" | ReportError | "limit" | "failed" };

export async function sendReport(_previous: ReportFormState, form: FormData): Promise<ReportFormState> {
  const now = new Date();
  const parsed = parseReport(form, now.getTime());
  if (!parsed.ok) return { status: parsed.reason === "bot" ? "sent" : parsed.reason };

  // The hash key: its own secret if set, else the database address, which is
  // secret already and is there wherever the form can work at all.
  const secret = process.env.REPORT_HASH_KEY || process.env.DATABASE_URL;
  if (!secret) return { status: "failed" };
  // The first address is the reader's; the host's proxy sets the header.
  const address = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  try {
    const result = await saveReport(getPrisma(), parsed.report, senderDayKey(address, now, secret));
    if (result === "limit") return { status: "limit" };
    if (result === "no-project") return { status: "invalid" };
    // The same report twice in a day is already on record: nothing more to say.
    return { status: "sent" };
  } catch (error) {
    console.error("sendReport failed", error);
    return { status: "failed" };
  }
}
