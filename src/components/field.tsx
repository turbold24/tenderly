/**
 * Search input and select, each with a visible label. Inputs are 16px so
 * phones do not zoom on focus; borders are `border-strong`. The select is
 * Radix's listbox, its rows styled like the district switcher's.
 */
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, Search } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

const LABEL = "text-small font-semibold text-fg";
const CONTROL =
  "box-border min-h-11 w-full rounded-md border border-line-strong bg-surface px-3 font-[inherit] text-body text-fg";

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    // One column that may shrink, so a long selected option is cut short and does not widen the field.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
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

type SelectOption = { value: string; label: string; disabled?: boolean };

/** The select on its own, for a label the caller lays out (`htmlFor` the same id). */
export function SelectControl({ id, value, options, onChange }: {
  id: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger
        id={id}
        className={cx(
          CONTROL,
          "group flex cursor-pointer items-center justify-between gap-2 text-left transition-colors hover:border-fg-muted data-[state=open]:border-brand",
        )}
      >
        <span className="min-w-0 truncate">
          <Select.Value />
        </span>
        <Select.Icon asChild>
          <ChevronDown aria-hidden="true" size={18} className="flex-none text-fg-muted transition-transform duration-(--duration-base) group-data-[state=open]:rotate-180" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className="td-select-pop z-(--z-popover) max-h-[min(22rem,var(--radix-select-content-available-height))] w-max max-w-[calc(100vw-2rem)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface shadow-md"
        >
          <Select.Viewport className="p-1">
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-small font-medium text-fg outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:text-fg-muted data-[highlighted]:bg-surface-muted data-[state=checked]:bg-brand-soft data-[state=checked]:font-semibold data-[state=checked]:text-link"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check aria-hidden="true" size={16} className="flex-none" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export function SelectField({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label}>
      <SelectControl id={id} value={value} options={options} onChange={onChange} />
    </Field>
  );
}
