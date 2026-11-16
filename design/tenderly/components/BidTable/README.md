# BidTable

The bids of a tender: supplier, evaluation result and price.

**Use** in the Тендер step.

**Provide** for each bid: supplier name, price (or unknown) and evaluation result.

**Do**
- Caption the table with the counts: "3 үнийн санал, 2 нь хасагдсан".
- Mark the selected bid with the "Шалгарсан" tag and eliminated bids with "Хасагдсан".
- Right-align prices from 640px.

**Don't**
- Don't scroll sideways on phones: below 640px each row restacks into supplier and result on one line, price on the next.
- Don't sort or highlight by price in a way that suggests a judgement.
- Don't use state colours for evaluation results: the tags are not verification states.

**Accessibility**
- A real `<table>` with `<caption>`, `<thead>` and `<th scope="col">`.
- Below 640px the header row is visually hidden but still read; the price cell shows its label from `data-label`.
- If the rows are restyled with `display: grid`, add `role="table"`, `role="row"` and `role="cell"` so the table is still announced as one.
