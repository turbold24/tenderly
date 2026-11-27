/**
 * The link a reader follows to send in a missing document: the team's Google
 * Form, opened with the project and the missing item already filled in. The
 * answers land in a spreadsheet of their own for the team to review; the site itself stores and
 * sends nothing.
 *
 * With no SUBMIT_FORM_URL there is no link and the pages leave it out, the
 * same way the assistant is off without ANTHROPIC_API_KEY. Read at request
 * time, in server components only.
 *
 * Only public record IDs and labels go into the link, never anything about
 * the reader.
 */

/** "123456" or "entry.123456" → "entry.123456"; anything else is ignored. */
function entryKey(value: string | undefined): string | null {
  const digits = /^(?:entry\.)?(\d+)$/.exec(value?.trim() ?? "")?.[1];
  return digits ? `entry.${digits}` : null;
}

function formBase(): URL | null {
  const raw = process.env.SUBMIT_FORM_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function submitEnabled(): boolean {
  return formBase() !== null;
}

/**
 * The form's address with `projectId` and `item` prefilled, or null when the
 * form is not configured. A field whose entry ID is not set is left for the
 * reader to fill in.
 */
export function submitFormHref(target: { projectId: string; item: string }): string | null {
  const url = formBase();
  if (!url) return null;
  // Whatever the configured link carried (an old prefill, tracking) is dropped.
  url.search = "";
  url.hash = "";
  url.searchParams.set("usp", "pp_url");
  const project = entryKey(process.env.SUBMIT_FORM_ENTRY_PROJECT);
  const item = entryKey(process.env.SUBMIT_FORM_ENTRY_ITEM);
  if (project) url.searchParams.set(project, target.projectId);
  if (item) url.searchParams.set(item, target.item);
  return url.toString();
}
