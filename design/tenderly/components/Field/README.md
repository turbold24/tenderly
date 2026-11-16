# Field

Search input, select and filter chips.

**Use** for search and filtering. The site is read-only, so there are no other forms.

**Provide** a label for every control and the options for selects and chips.

**Do**
- Keep inputs at 16px so phones do not zoom on focus.
- Show a pressed chip with a 2px `brand` border, the tint and a check icon.

**Don't**
- Don't use a placeholder as the label.
- Don't make chips shorter than 44px.

**Accessibility**
- `<label for>` on inputs and selects; chips are `<button aria-pressed>` inside a `role="group"` with a label.
- Control borders are `border-strong`: 3.89:1 on `surface` light, 4.03:1 dark.
- Focus: the same 2px ring as everywhere.
