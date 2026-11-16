# MoneyTrailStepper

The four steps of the money trail as one folded strip: Төсөв, Тендер, Гэрээ, Санхүүжилтийн гүйцэтгэл.

This is the signature component: one strip, folded but never broken. Each segment is cut with the same 45° slit, and a step with no document is still part of the strip, drawn hollow.

**Use** at the top of a project page as the navigation between the four step cards, and in its compact form in project list rows.

**Provide** for each step: its name, one of three states, and optionally one fact.

| State | Segment | Label | Icon |
| --- | --- | --- | --- |
| has data | solid `brand` | Олдсон | `search-check` |
| searched, not found | dashed rails in the gap tone | Хайсан, олдоогүй | `search-x` |
| not searched | dotted rails, no fill | Хайгаагүй | `search-slash` |

**Do**
- Always show all four steps in the same order.
- Vertical below 640px, horizontal from 640px.
- Show at most one fact per step, and only for steps that have data.

**Don't**
- Don't drop a step that has no data: the gap is the information.
- Don't colour a missing step red or orange.
- Don't add percentages or a "progress" reading: the strip shows which documents exist, not how far a project has gone.
- Don't use the 45° slit elsewhere.

**Accessibility**
- `<nav aria-label="Мөнгөний мөр">` with an `<ol>`; each step is a link to its step card.
- The selected step has `aria-current="step"` and is shown with weight and an underline.
- State is text plus icon, never the segment alone. Segments are `aria-hidden`.
- Each link is at least 64px high on phones. Arrow keys are not needed: the steps are ordinary links in tab order.
- Compact form: the strip is `aria-hidden` and a `.td-sr` sentence spells out all four states.
