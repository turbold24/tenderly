# FinancingBar

Money paid against the year's budget, with the report date.

**Use** in the Санхүүжилтийн гүйцэтгэл step.

**Provide** the year's budget, the paid amount (or nothing if unknown) and the report date.

**Do**
- Title it "Санхүүжилтийн гүйцэтгэл".
- Show two bars: the budget outlined, the paid amount solid. Always print both amounts.
- Print the report date and the line "Мөнгөн гүйлгээг харуулна, ажлын явцыг биш."

**Don't**
- Never write "N% дууссан" or any percentage.
- Don't draw it as a single filling bar, with stripes, rounded caps or animation: that reads as construction progress.
- Don't turn it red when paid exceeds budget; print both amounts and let a signal say so.

**Accessibility**
- `<section aria-labelledby>` with its heading.
- Both bars are `aria-hidden`. The two labelled amounts and the date carry everything.
- Not `role="progressbar"`: nothing is progressing.
- The paid width is `paid / budget`, capped at 100%.
