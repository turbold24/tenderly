/**
 * Search input and select, each with a visible label. Inputs are 16px so
 * phones do not zoom on focus; borders are `border-strong`.
 */
import { Search } from "lucide-react";
import type { ReactNode } from "react";

const LABEL = "text-[14px] leading-5 font-semibold text-fg";
const CONTROL =
  "box-border min-h-11 w-full rounded-md border border-line-strong bg-surface px-3 font-[inherit] text-[16px] leading-6 text-fg";

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function SearchField({ id, label, placeholder, value, onChange }: {
  id: string;
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label}>
      <div className="relative">
        <Search aria-hidden="true" size={18} className="pointer-events-none absolute top-1/2 left-3 -mt-[9px] text-fg-muted" />
        <input
          id={id}
          type="search"
          className={`${CONTROL} pl-10 placeholder:text-fg-muted placeholder:opacity-100`}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </Field>
  );
}

export function SelectField({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label}>
      <select id={id} className={`${CONTROL} td-select`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
