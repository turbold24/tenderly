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
   as blank. **Added to the live Google Sheet on 2026-11-27** (see "The live
   sheet" below).
   - `Tenders`: `awarded_at`, `award_notice_published_at`, `category`
   - `Progress`: `paid_amount`, `paid_amount_unit`, `year_budget_amount`,
     `year_budget_amount_unit`
   In the Google Sheet the two new amount columns have the *Plain text*
   number format from row 7 down, like the other amount columns, so decimals
   are not rounded on download.

6. Two new tabs, `Complaints` and `Blacklist` (2026-11-27), and
   `complaint_search_status` on `Tenders` after `reported_bidder_count`.
   Both tabs are optional: a directory without the file, and a sheet without
   the tab, read as a tab with no rows. **The live Google Sheet has neither
   tab yet**; `complaint_search_status` was added to it on 2026-11-27.

7. Eight more optional columns (2026-11-27), for the risk index: on
   `Tenders`, after `complaint_search_status`: `deadline_extension_count`,
   `documents_amended_at`, `evaluation_extended`,
   `award_notice_search_status`, `retender_of`; on `Contracts`, after
   `extended_end_date`: `extension_count`, `supplier_changed`,
   `supplier_founded_at`. **Added to the live Google Sheet on 2026-11-27.**
   `evaluation_extended` and `supplier_changed` are TRUE/FALSE *dropdowns*
   there, not checkboxes: an unticked checkbox downloads as FALSE and cannot
   say "not known".

8. Three more optional columns on `Tenders` (2026-11-28): `bid_deadline_at`
   after `published_at`, `opened_time` after `opened_at`, and
   `cancellation_reason_search_status` after `retender_of`. **Added to the
   live Google Sheet on 2026-11-27**, once the code that reads them was on
   `main`. The two time columns have the *Plain text* format from row 7
   down, so Sheets does not rewrite the time on download.

9. One more optional column on `Contracts` (2026-11-28):
   `handover_search_status` after `handover_source_page`, for the core
   index's Ү14. **Not in the live Google Sheet yet**: add it only after the
   code that reads it is on `main`, as a dropdown of `SEARCHED_NOT_FOUND` /
   `FOUND` that may be left blank.

Column order does not matter to the importer, only the names on row 5.

## The live sheet

The nineteen columns of items 5 to 8 were added to the live Google Sheet on
2026-11-27 (the three of item 8 after the code that reads them reached
`main`), and a `--check` run of the sync found no problems after each batch.
They differ from these files in one way: in the live sheet they sit **at
the right end of each tab, after `notes`**, in the order below, not beside
the columns they relate to. Inserting them in the middle would have given
them the date formats and dropdowns of their neighbours.

- `Tenders`: `awarded_at`, `award_notice_published_at`, `category`,
  `complaint_search_status`, `deadline_extension_count`,
  `documents_amended_at`, `evaluation_extended`,
  `award_notice_search_status`, `retender_of`, `bid_deadline_at`,
  `opened_time`, `cancellation_reason_search_status`
- `Contracts`: `extension_count`, `supplier_changed`, `supplier_founded_at`
- `Progress`: `paid_amount`, `paid_amount_unit`, `year_budget_amount`,
  `year_budget_amount_unit`

Every data cell in them is *Plain text*, so a date, a count or an amount is
read exactly as typed. The three search-status columns, the two TRUE/FALSE
columns and the two amount-unit columns are dropdowns that may be left
blank. All cells are still empty: the indicators that read them stay
"Тооцох боломжгүй" until the team fills them in.

**Add a column to the live sheet only after the code that knows it is
deployed.** An unknown name on row 5 stops every import.
