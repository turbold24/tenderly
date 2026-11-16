# Badge

A state as an icon, a word and a colour.

**Use** for the eleven states, and nothing else.

**Provide** the state. The label and icon are fixed per state.

| Set | State | Class |
| --- | --- | --- |
| Verification | VERIFIED, UNVERIFIED, REJECTED | `td-badge--verified`, `--unverified`, `--rejected` |
| Signal status | FIRED, NOT_FIRED, NOT_COMPUTABLE | `--fired`, `--not-fired`, `--not-computable` |
| Signal category | ATTENTION, DATA_GAP | `--attention`, `--data-gap` |
| Search status | FOUND, SEARCHED_NOT_FOUND, NOT_SEARCHED | `--found`, `--searched-not-found`, `--not-searched` |

**Do**
- Always show icon and label together.
- Keep the fixed label for each state.

**Don't**
- Don't use a badge without its label, or colour alone.
- Don't give ATTENTION a triangle, an exclamation mark, red or orange.
- Don't invent new colours for new states: map them to an existing tone.

**Accessibility**
- A `<span>`; the icon is `aria-hidden` and the label is the accessible text.
- Text on fill is at least 6.5:1 in both themes (see Contrast).
- Missing-information states also differ by border: dashed. Not searched is dotted.
- Badges are not interactive. For a filter use the chip in Field.
