# data/template

Column template for the import: one CSV per sheet tab, exported from
`tusviin-mur-data-collection-template.xlsx` (the PM's data collection sheet,
version of 2026-11-14) following [docs/sheets.md](../../docs/sheets.md):

- the header is sheet row 5; rows 1–4 (title, instructions) and row 6
  (column descriptions) are not exported;
- the rows that follow are the sheet's ЖИШЭЭ example rows, which the importer
  skips;
- values are written the way Google Sheets displays them (dates
  `YYYY-MM-DD`, amounts with thousands separators, e.g. `300,000,000`).

| Sheet tab    | CSV file               |
| ------------ | ---------------------- |
| `AdminUnits` | `admin_units.csv`      |
| `Projects`   | `projects.csv`         |
| `Sources`    | `source_documents.csv` |
| `Budgets`    | `budget_lines.csv`     |
| `Tenders`    | `tenders.csv`          |
| `Bids`       | `bids.csv`             |
| `Contracts`  | `contracts.csv`        |
| `Progress`   | `progress_reports.csv` |

These headers are the source of truth for column names. Re-export this
folder whenever the sheet's columns change.
