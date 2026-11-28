"use client";

/**
 * "Гомдол, мэдээлэл илгээх": the form a reader sends the team a report
 * about this project with. The issues arrive already ordered for the project
 * (lib/reports/issues.ts); picking one fills the text box with a sentence the
 * reader can send as it is or change. Asks for nothing about the reader.
 */
import { Check, MessageSquarePlus } from "lucide-react";
import { useActionState, useEffect, useId, useState } from "react";
import { REPORTS } from "@/lib/labels";
import { type ReportFormState, sendReport } from "@/lib/reports/action";
import { OTHER_ISSUE } from "@/lib/reports/issues";
import { REPORT_FIELDS, REPORT_LIMITS } from "@/lib/reports/form";
import { Button } from "./button";

export type ReportIssueOption = { key: string; label: string; starter: string; suggested: boolean };

const IDLE: ReportFormState = { status: "idle" };

export function ReportForm({ projectId, issues }: { projectId: string; issues: ReportIssueOption[] }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  // A new key gives the next report a form (and an action state) of its own.
  const [round, setRound] = useState(0);

  if (!open) {
    return (
      <div>
        <Button variant="soft" onClick={() => setOpen(true)}>
          <MessageSquarePlus aria-hidden="true" size={16} />
          {REPORTS.open}
        </Button>
      </div>
    );
  }
  return <Form key={round} id={id} projectId={projectId} issues={issues} onClose={() => setOpen(false)} onAgain={() => setRound((n) => n + 1)} />;
}

function Form({ id, projectId, issues, onClose, onAgain }: {
  id: string;
  projectId: string;
  issues: ReportIssueOption[];
  onClose: () => void;
  onAgain: () => void;
}) {
  const [state, action, pending] = useActionState(sendReport, IDLE);
  const [issue, setIssue] = useState("");
  const [text, setText] = useState("");
  // Set in the browser: the server checks that a person's time passed since.
  const [openedAt, setOpenedAt] = useState("");
  useEffect(() => setOpenedAt(String(Date.now())), []);

  function pick(option: ReportIssueOption) {
    setIssue(option.key);
    // Replace the box only while it holds nothing of the reader's own.
    if (text.trim() === "" || issues.some((i) => i.starter === text)) setText(option.starter);
  }

  if (state.status === "sent") {
    return (
      <div role="status" className="grid gap-2 rounded-md border border-verified-border bg-verified-bg p-4">
        <p className="m-0 flex items-center gap-2 text-body font-semibold text-verified-text">
          <Check aria-hidden="true" size={18} className="flex-none" />
          {REPORTS.sentTitle}
        </p>
        <p className="m-0 text-small text-fg">{REPORTS.sentText}</p>
        <div>
          <Button variant="ghost" className="-ml-4" onClick={onAgain}>
            {REPORTS.again}
          </Button>
        </div>
      </div>
    );
  }

  const error = state.status === "idle" ? null : REPORTS.errors[state.status];
  const other = issue === OTHER_ISSUE;
  const hasSuggested = issues.some((i) => i.suggested);

  return (
    <form action={action} className="grid gap-4 rounded-md border border-line-strong p-4">
      <input type="hidden" name={REPORT_FIELDS.projectId} value={projectId} />
      <input type="hidden" name={REPORT_FIELDS.openedAt} value={openedAt} />
      {/* Not for people: off screen, out of the tab order and unannounced. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name={REPORT_FIELDS.trap} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-small font-semibold text-fg">{REPORTS.issueLegend}</legend>
        <div className="flex flex-wrap gap-2">
          {issues.map((option) => (
            <label
              key={option.key}
              className={
                "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-small font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus " +
                "has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-on-ink " +
                (option.suggested ? "border-brand-border bg-brand-soft text-fg" : "border-line-strong bg-surface text-fg hover:bg-surface-muted")
              }
            >
              <input
                type="radio"
                name={REPORT_FIELDS.issue}
                value={option.key}
                checked={issue === option.key}
                onChange={() => pick(option)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
        {hasSuggested ? <p className="m-0 text-small text-fg-muted">{REPORTS.suggestedHint}</p> : null}
      </fieldset>

      <div className="grid gap-1.5">
        <label htmlFor={`${id}-text`} className="text-small font-semibold text-fg">
          {other ? REPORTS.textLabelOther : REPORTS.textLabel}
        </label>
        <textarea
          id={`${id}-text`}
          name={REPORT_FIELDS.text}
          rows={4}
          maxLength={REPORT_LIMITS.textChars}
          required={other}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby={`${id}-hint`}
          className="box-border w-full resize-y rounded-md border border-line-strong bg-surface p-3 font-[inherit] text-body text-fg"
        />
        <p id={`${id}-hint`} className="m-0 flex flex-wrap justify-between gap-x-4 gap-y-1 text-small text-fg-muted">
          <span>{REPORTS.textHint}</span>
          <span className="tabular-nums">
            {text.length} / {REPORT_LIMITS.textChars}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending || issue === "" || openedAt === ""}>
          {pending ? REPORTS.sending : REPORTS.send}
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={pending}>
          {REPORTS.cancel}
        </Button>
        <span role="alert" className="text-small font-medium text-rejected-text">
          {error}
        </span>
      </div>
    </form>
  );
}
