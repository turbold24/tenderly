# data/template

Column template for the import: each tab of the PM's data collection sheet,
laid out exactly as Google Sheets' *File → Download → Comma-separated values*
produces it (see [docs/sheets.md](../../docs/sheets.md)):

- rows 1–4: title and instructions (ignored by the importer);
- row 5: the column names — **the source of truth for the importer's columns**;
- row 6: a description of each column (ignored);
- row 7 on: the sheet's ЖИШЭЭ example rows (skipped by the importer).

Importing this folder as is loads nothing: every data row is an example.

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

## Changes the Google Sheet still needs

Exported from `tusviin-mur-data-collection-template.xlsx` (2026-11-14), then
changed as agreed on 2026-11-14. Make the same changes in the Google Sheet:

1. Rename the amount columns (row 5):
   - `Budgets`: `amount_mnt` → `amount`
   - `Tenders`: `budget_amount_mnt` → `budget_amount`
   - `Bids`: `price_mnt` → `price`
   - `Contracts`: `contract_amount_mnt` → `contract_amount`
2. In `Contracts`, add four columns (with these row 6 descriptions):
   - `amendment_source_document_id` (after `extended_end_date`):
     "extended_end_date байвал заавал: сунгалтын нэмэлт өөрчлөлтийн Sources дахь ID"
   - `amendment_source_page`: "Нэмэлт өөрчлөлтийн хуудас/заалт байвал"
   - `handover_source_document_id` (after `handed_over_at`):
     "handed_over_at байвал заавал: хүлээлгэн өгсөн актын Sources дахь ID"
   - `handover_source_page`: "Актын хуудас/заалт байвал"
3. The `Заавар` tab still mentions `amount_mnt` and the old export rule
   (rows 1–4 and 6 removed before export); update its text to match
   docs/sheets.md.

Column order does not matter to the importer, only the names on row 5.
