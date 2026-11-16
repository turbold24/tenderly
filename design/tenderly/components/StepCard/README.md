# StepCard

What is known about one step: facts, verification status and source, or the reason there is nothing to show.

**Use** one per step on a project page, in step order.

**Provide** the step number and name, the search status, and either a facts list with a verification status and a source, or an empty state.

| Empty state | Title | Border |
| --- | --- | --- |
| not searched | Хайгаагүй | dotted |
| searched, not found | Хайсан, олдоогүй | dashed |
| no information | Мэдээлэл алга | solid hairline |

**Do**
- Put the search status badge in the header and the verification badge beside the source.
- Give every facts list a source link.
- In an empty state say why it is empty in one sentence, and for "Хайсан, олдоогүй" say where the search was made.

**Don't**
- Don't leave a card blank or hide it when there is no data.
- Don't show a fact without a source.
- Don't write "0 ₮" for an unknown amount: use the Amount unknown state.

**Accessibility**
- `<article aria-labelledby>` pointing at its `<h3>`.
- Facts are a `<dl>`; each row is a `<div>` holding one `<dt>` and one `<dd>`.
- The empty-state icon is `aria-hidden`; the title carries the meaning.
- The source link opens in a new tab and says so in `.td-sr` text.
