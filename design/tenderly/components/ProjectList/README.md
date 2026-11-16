# ProjectList

Search, three filters and a project card.

**Use** on the project index.

**Provide** the query, the filter options (хороо, дохио, хайлтын төлөв) and for each project: name, district and khoroo, the four step states, signal categories and one headline amount.

**Do**
- Stack search and filters on phones; one row from 640px.
- Show the result count as text: "1 төсөл".
- In each card show the compact money trail, the signal category badges and a compact amount.

**Don't**
- Don't rank projects by signals or call any list "problem projects".
- Don't truncate project names: let them wrap.

**Accessibility**
- The filters are a `<form role="search">` with a visible `<label>` on every control.
- The count is `role="status"` so a change is announced.
- The project name is the link; its `::after` stretches the hit area over the card, and nothing else in the card is interactive.
- The compact trail is `aria-hidden` with a `.td-sr` sentence listing the four states.
