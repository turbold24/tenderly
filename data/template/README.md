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
| `Complaints` | `complaints.csv`       |
| `Blacklist`  | `blacklist.csv`        |

## Changes from the original workbook

Exported from `tusviin-mur-data-collection-template.xlsx` (2026-11-14), then
changed as agreed on 2026-11-14. The live Google Sheet received the same
changes on 2026-11-14 (its row-5 headers were checked against these files):

1. Amount columns renamed (row 5):
   - `Budgets`: `amount_mnt` → `amount`
   - `Tenders`: `budget_amount_mnt` → `budget_amount`
   - `Bids`: `price_mnt` → `price`
   - `Contracts`: `contract_amount_mnt` → `contract_amount`
2. `Contracts` gained four columns (row 6 descriptions in parentheses):
   - `amendment_source_document_id` after `extended_end_date`
     ("extended_end_date байвал заавал: сунгалтын нэмэлт өөрчлөлтийн Sources дахь ID")
   - `amendment_source_page` ("Нэмэлт өөрчлөлтийн хуудас/заалт байвал")
   - `handover_source_document_id` after `handed_over_at`
     ("handed_over_at байвал заавал: хүлээлгэн өгсөн актын Sources дахь ID")
   - `handover_source_page` ("Актын хуудас/заалт байвал")
3. In the Google Sheet only: the four amount columns and the four new
   `Contracts` columns use the *Plain text* number format from row 7 down, so
   decimals are not rounded on download and page numbers are not turned into
   dates; the `Заавар` tab text was updated to match docs/sheets.md.
4. `Projects` gained `district_code` after `admin_unit_code` (2026-11-26), for
   the city-wide scope. The importer accepts a `Projects` tab without it and
   reads the district from the first part of `project_id`; the live Google
   Sheet has not been changed yet.

5. `Tenders` gained three columns after `opened_at`, and `Progress` four
   after `percent` (2026-11-27), for the risk index (README, "The risk
   index"). The importer accepts both tabs without them and reads every cell
   as blank; **the live Google Sheet has not been changed yet**.
   - `Tenders`: `awarded_at`, `award_notice_published_at`, `category`
   - `Progress`: `paid_amount`, `paid_amount_unit`, `year_budget_amount`,
     `year_budget_amount_unit`
   In the Google Sheet the two new amount columns need the *Plain text*
   number format from row 7 down, like the other amount columns, or decimals
   are rounded on download.

6. Two new tabs, `Complaints` and `Blacklist` (2026-11-27), and
   `complaint_search_status` on `Tenders` after `reported_bidder_count`.
   Both tabs are optional: a directory without the file, and a sheet without
   the tab, read as a tab with no rows. **The live Google Sheet has neither
   tab yet.**

7. Eight more optional columns (2026-11-27), for the risk index: on
   `Tenders`, after `complaint_search_status`: `deadline_extension_count`,
   `documents_amended_at`, `evaluation_extended`,
   `award_notice_search_status`, `retender_of`; on `Contracts`, after
   `extended_end_date`: `extension_count`, `supplier_changed`,
   `supplier_founded_at`. **The live Google Sheet has none of them yet.**
   `evaluation_extended` and `supplier_changed` must be TRUE/FALSE
   *dropdowns*, not checkboxes: an unticked checkbox downloads as FALSE and
   cannot say "not known".

8. Three more optional columns on `Tenders` (2026-11-28): `bid_deadline_at`
   after `published_at`, `opened_time` after `opened_at`, and
   `cancellation_reason_search_status` after `retender_of`. **The live
   Google Sheet has none of them yet.** The two time columns need the *Plain
   text* format from row 7 down, or Sheets rewrites the time on download.

Column order does not matter to the importer, only the names on row 5.
