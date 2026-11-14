# How to fill in the data sheets

This is the guide for the person who fills in the Google Sheet behind
Төсвийн мөр. The sheet has **8 tabs**. Each tab is downloaded as one CSV file
and loaded into the website. The website checks every row before loading
anything, and if something is wrong it tells you the **file, row number and
column** to fix.

The examples below come from our fictional sample data (`data/sample/`),
which is why every name starts with "ЖИШЭЭ". Never put sample values into
the real sheet.

## The five golden rules

1. **Only facts from a document.** Every fact needs a document behind it.
   Add the document to `source_documents` first, then refer to it by its ID.
   If you cannot point to a document, do not enter the fact.
2. **Companies only.** Never enter a private person: no names of
   individuals, no personal register numbers (like УБ12345678), no phone
   numbers. Bidders and contractors are entered by their company register
   number and company name.
3. **Blank means "we don't know".** Leave a cell empty when the information
   is missing. Do not type "-", "0", "байхгүй" or "N/A". Where "we checked
   and it is not there" matters, there is a separate value for it (for
   example `UNKNOWN` versus `COMPLETE` for bid lists).
4. **Copy, don't calculate.** Enter numbers and names exactly as the
   document gives them. Do not add up amounts, convert units or fix
   spelling. The website does the arithmetic.
5. **Never change an ID once it is used.** IDs (D001, P001, T001…) connect
   the tabs. Changing one breaks every row that refers to it. If a row was
   a mistake, delete it; do not reuse its ID for something else.

## Formats

**Dates** are always written `YYYY-MM-DD`, for example `2026-03-15`.
Google Sheets likes to turn dates into its own format. To stop it: select the
date columns → *Format* → *Number* → *Plain text*, then type the dates.

**Amounts** are written in two columns: the number, and its unit.

- Type the number the way the document shows it, without the currency:
  `280`, `300,000`, `1 250 000` and `158.5` are all fine.
- Commas and spaces separate thousands. **Decimals always use a dot.**
  `1250,5` is rejected because it is unclear.
- In the unit column choose the unit the document uses:

  | Unit           | Means              | Document says           | You type                       | Stored as        |
  | -------------- | ------------------ | ----------------------- | ------------------------------ | ---------------- |
  | `MNT`          | төгрөг             | 298,000,000 төгрөг      | `298,000,000` + `MNT`          | 298,000,000 ₮    |
  | `THOUSAND_MNT` | мянган төгрөг      | 300,000.0 мянган төгрөг | `300,000.0` + `THOUSAND_MNT`   | 300,000,000 ₮    |
  | `MILLION_MNT`  | сая төгрөг         | 158.5 сая төгрөг        | `158.5` + `MILLION_MNT`        | 158,500,000 ₮    |

- The website keeps what you typed and shows it next to the converted
  amount. Amounts are stored in whole tugrik: if the result has möngö
  (e.g. `1,234.56` MNT) it is rounded to the nearest tugrik.

**IDs** are short codes you make up: `D001`, `D002`… for documents, `P001`…
for projects, `T001`… for tenders. Use only Latin letters, digits, `-` and
`_`, with no spaces. Upper and lower case count as the same ID, so `P001` and
`p001` cannot both exist.

**Choice columns** accept only the values listed for that column (lower case
is fine). Tip: add a dropdown with *Data* → *Data validation* → *Dropdown*.

**TRUE/FALSE columns**: use a checkbox (*Insert* → *Checkbox*). An empty cell
counts as FALSE.

**Page numbers** (`source_page`): the page of the PDF where the fact
appears. If it spans several pages, give the first.

**Your own notes**: add any extra column whose name starts with `_`
(for example `_notes`). The website ignores those columns. Any other unknown
column name is reported as an error, because it is usually a typo.

**Empty rows** are skipped. Error messages use the same row numbers you see
in Google Sheets (the column names are row 1).

## Downloading the files

For each tab: *File* → *Download* → *Comma-separated values (.csv)*. Google
names the file "<spreadsheet name> - <tab name>.csv"; rename it to exactly the
name below (for example `projects.csv`) and put all eight files in
`data/sheets/`. All eight files must be there, even if a tab only has its
column names.

Fill in the tabs in this order, because later tabs refer to earlier ones:

1. [`admin_units.csv`](#admin_unitscsv)
2. [`source_documents.csv`](#source_documentscsv)
3. [`projects.csv`](#projectscsv)
4. [`budget_lines.csv`](#budget_linescsv)
5. [`tenders.csv`](#tenderscsv)
6. [`bids.csv`](#bidscsv)
7. [`contracts.csv`](#contractscsv)
8. [`progress_reports.csv`](#progress_reportscsv)

In the tables below, **Required** means: *Yes* — never blank; *No* — may be
blank; *If …* — required only in that situation.

---

## `admin_units.csv`

Territorial units: the city, the district and its khoroos. **One row per
unit.** Usually filled in once. Codes are the official territorial codes; the
README says which official list they come from.

| Column        | Required | What to enter                                              | Allowed values / format          | Example         |
| ------------- | -------- | ---------------------------------------------------------- | -------------------------------- | --------------- |
| `code`        | Yes      | The official code of the unit                              | Letters, digits, `-`, `_`        | `SAMPLE-BZD-01` |
| `name`        | Yes      | Official name                                              | Text                             | ЖИШЭЭ 1-р хороо |
| `level`       | Yes      | What kind of unit it is                                    | `CITY` (хот), `DISTRICT` (дүүрэг), `KHOROO` (хороо) | `KHOROO` |
| `parent_code` | No       | `code` of the unit this one belongs to. Blank for the city | A `code` from this tab           | `SAMPLE-BZD`    |

## `source_documents.csv`

Every document that a fact comes from: resolutions, tender pages, evaluation
reports, contracts, progress reports, acceptance acts. **One row per
document.**

| Column         | Required | What to enter                                                              | Allowed values / format       | Example |
| -------------- | -------- | -------------------------------------------------------------------------- | ----------------------------- | ------- |
| `id`           | Yes      | Your own ID for the document                                               | `D001`, `D002`…               | `D001`  |
| `url`          | Yes      | Web address where the document is published                                | Starts with `https://` or `http://` | `https://example.org/sample/budget-2026.pdf` |
| `archive_url`  | No       | Address of an archived copy, **only if one was actually saved** (e.g. on web.archive.org) | Web address | `https://example.org/sample-archive/budget-2026.pdf` |
| `file_path`    | No       | Where our saved copy is in the project folder, if we have one              | Text                          | `documents/D001.pdf` |
| `publisher`    | Yes      | Organisation that published the document                                   | Text                          | ЖИШЭЭ Дүүргийн ИТХ |
| `title`        | Yes      | Title as written on the document                                           | Text                          | ЖИШЭЭ Дүүргийн 2026 оны төсвийг батлах тухай тогтоол |
| `doc_type`     | Yes      | Kind of document                                                           | See the list below            | `BUDGET_RESOLUTION` |
| `published_at` | No       | Date on the document, or when it was published. Blank if not shown         | `YYYY-MM-DD`                  | `2025-12-10` |
| `retrieved_at` | Yes      | Date you downloaded or looked at it                                        | `YYYY-MM-DD`                  | `2026-01-15` |
| `sha256`       | No       | Fingerprint of the saved file. Developers fill this in; leave it blank     | 64 characters `0-9a-f`        |         |

`doc_type` values:

| Value                | Meaning                                                        |
| -------------------- | -------------------------------------------------------------- |
| `BUDGET_RESOLUTION`  | ИТХ-ын тогтоол: төсөв батлах, тодотгох                         |
| `BUDGET_DOCUMENT`    | Other budget document: annex, list of investments              |
| `TENDER_NOTICE`      | Тендерийн урилга / зар                                         |
| `TENDER_EVALUATION`  | Үнэлгээний хорооны тайлан, дүгнэлт                             |
| `TENDER_AWARD`       | Гэрээ байгуулах эрх олгосон мэдэгдэл                           |
| `CONTRACT`           | Гэрээ                                                          |
| `CONTRACT_AMENDMENT` | Гэрээний нэмэлт, өөрчлөлт (for example a deadline extension)   |
| `PROGRESS_REPORT`    | Гүйцэтгэлийн / явцын тайлан                                    |
| `ACCEPTANCE_ACT`     | Ашиглалтад оруулах / хүлээн авах комиссын акт                  |
| `OTHER`              | Anything else                                                  |

## `projects.csv`

**One row per project**, that is, one item in the district's budget list.
The name and location must come from the budget document, so every project
needs at least one row in `budget_lines.csv`.

| Column            | Required        | What to enter                                                       | Allowed values / format                | Example |
| ----------------- | --------------- | ------------------------------------------------------------------- | -------------------------------------- | ------- |
| `id`              | Yes             | Your own ID for the project                                         | `P001`, `P002`…                        | `P001`  |
| `slug`            | Yes             | The project's web address: `/tusul/<slug>`. Changing it changes the address | lowercase Latin letters and digits joined by single hyphens | `zhishee-tsetserleg-urgutgul` |
| `name`            | Yes             | Project name exactly as in the budget document                      | Text                                   | ЖИШЭЭ Цэцэрлэгийн барилгын өргөтгөл |
| `admin_unit_code` | Yes             | The khoroo where the work is; the district if it covers the whole district | A `code` from `admin_units.csv` | `SAMPLE-BZD-01` |
| `fiscal_year`     | Yes             | Budget year                                                         | 4 digits                               | `2026`  |
| `lat`             | No              | Latitude of the site. Fill in `lat` and `lng` together or not at all | Decimal with a dot, about 47.9        | `47.9172` |
| `lng`             | No              | Longitude of the site                                               | Decimal with a dot, about 106.9        | `106.9581` |
| `location_note`   | If `lat`/`lng`  | How the point was found                                             | Text                                   | Төсвийн баримтад заасан хаягаар Google Maps-аас |

## `budget_lines.csv`

Every amount a budget document gives for a project. **One row per amount.**
A project often has several rows: the approved total cost, this year's
allocation, and later amendments.

- If the document gives both the total cost and this year's amount, enter
  two rows.
- When the budget is amended, **add** a new `AMENDED` row. Never overwrite
  the `APPROVED` row.
- If a document contradicts itself (two different amounts for the same
  thing on the same date), enter both rows. The website will show the
  budget as "Тодорхойгүй" (unclear) instead of picking one.

| Column               | Required | What to enter                                    | Allowed values / format | Example |
| -------------------- | -------- | ------------------------------------------------ | ----------------------- | ------- |
| `project_id`         | Yes      | Which project                                    | An `id` from `projects.csv` | `P001` |
| `kind`               | Yes      | Original approval or a later change              | `APPROVED` (анх баталсан), `AMENDED` (тодотгосон / өөрчилсөн) | `APPROVED` |
| `amount_scope`       | Yes      | What the amount covers                           | `TOTAL_COST` (төсөвт өртөг: the whole project), `YEAR_ALLOCATION` (тухайн жилд санхүүжүүлэх дүн) | `TOTAL_COST` |
| `budget_level`       | Yes      | Whose budget pays                                | `DISTRICT` (дүүргийн төсөв), `CAPITAL` (нийслэлийн төсөв), `STATE` (улсын төсөв) | `DISTRICT` |
| `amount`             | Yes      | The amount as written                            | Number (see *Formats*)  | `280` |
| `amount_unit`        | Yes      | Unit used in the document                        | `MNT`, `THOUSAND_MNT`, `MILLION_MNT` | `MILLION_MNT` |
| `resolution_no`      | Yes      | Number of the resolution or decision; for a law, its name | Text           | ЖИШЭЭ-01 |
| `decided_at`         | Yes      | Date the resolution was adopted                  | `YYYY-MM-DD`            | `2025-12-10` |
| `source_document_id` | Yes      | The document                                     | An `id` from `source_documents.csv` | `D001` |
| `source_page`        | No       | Page number                                      | Whole number            | `4` |

## `tenders.csv`

Tenders (procurements) linked to a project. **One row per tender.** If a
tender is split into lots (багц), enter one row per lot that belongs to a
project and repeat the same `tender_code`.

Keep tenders you checked and found **not** to belong to the project: mark
them `REJECTED`, so nobody links them again. Rejected tenders are never
shown as the project's tender.

| Column                  | Required             | What to enter                                                    | Allowed values / format | Example |
| ----------------------- | -------------------- | ---------------------------------------------------------------- | ----------------------- | ------- |
| `id`                    | Yes                  | Your own ID for the tender row                                   | `T001`, `T002`…         | `T001` |
| `project_id`            | Yes                  | Which project                                                    | An `id` from `projects.csv` | `P001` |
| `tender_code`           | Yes                  | Tender number shown on the procurement website                   | Text                    | ЖИШЭЭ-2026-001 |
| `invitation_id`         | No                   | Invitation (урилга) number, if it is different                   | Text                    | ЖИШЭЭ-INV-0021 |
| `procuring_entity`      | Yes                  | Захиалагч: the organisation running the tender                   | Text                    | ЖИШЭЭ Дүүргийн Засаг даргын Тамгын газар |
| `method`                | Yes                  | Procurement method                                               | `OPEN` (нээлттэй тендер), `LIMITED` (хязгаарлалттай тендер), `QUOTATION` (харьцуулалт), `DIRECT` (шууд гэрээ), `CONSULTING` (зөвлөх үйлчилгээ), `COMMUNITY` (иргэдийн оролцоотой), `OTHER`, `UNKNOWN` | `OPEN` |
| `budget_amount`         | No                   | The tender's budget as stated in the tender notice               | Number                  | `300` |
| `budget_amount_unit`    | If `budget_amount`   | Unit                                                             | `MNT`, `THOUSAND_MNT`, `MILLION_MNT` | `MILLION_MNT` |
| `published_at`          | No                   | Date the tender was announced                                    | `YYYY-MM-DD`            | `2026-05-05` |
| `opened_at`             | No                   | Date bids were opened (нээлт)                                    | `YYYY-MM-DD`            | `2026-06-04` |
| `status`                | Yes                  | Status shown on the procurement website                          | `ANNOUNCED` (зарласан), `EVALUATING` (үнэлгээ хийгдэж буй), `AWARDED` (гэрээ байгуулах эрх олгосон), `CONTRACTED` (гэрээ байгуулсан), `CANCELLED` (цуцалсан / хүчингүй болсон), `UNSUCCESSFUL` (амжилтгүй болсон), `OTHER`, `UNKNOWN` | `CONTRACTED` |
| `match_method`          | Yes                  | How we know this tender is for this project                      | `CODE` (the documents share an identifier), `NAME` (the names match), `MANUAL` (a person linked them for another reason) | `CODE` |
| `verification_status`   | Yes                  | Has a team member checked the link?                              | `VERIFIED` (checked: correct), `UNVERIFIED` (not checked yet), `REJECTED` (checked: wrong project) | `VERIFIED` |
| `verified_at`           | If `VERIFIED`        | Date it was checked                                              | `YYYY-MM-DD`            | `2026-07-01` |
| `link_note`             | If `MANUAL`          | Why the tender belongs to the project (or why it was rejected)   | Text                    | ЖИШЭЭ: нэр төстэй боловч өөр хорооны ажил |
| `bid_list_status`       | Yes                  | Does `bids.csv` list every bid for this tender?                  | `COMPLETE` (all bids are listed), `PARTIAL` (some are listed, or we are not sure all are), `UNKNOWN` (no bid information yet) | `COMPLETE` |
| `reported_bidder_count` | If `COMPLETE`        | Number of bids **as stated in a document**. Blank if no document says. `0` only if a document says nobody bid | Whole number | `3` |
| `source_document_id`    | Yes                  | The tender notice or page                                        | An `id` from `source_documents.csv` | `D004` |

## `bids.csv`

Bids (offers) companies submitted to a tender. **One row per bid.**

| Column               | Required        | What to enter                                                  | Allowed values / format | Example |
| -------------------- | --------------- | -------------------------------------------------------------- | ----------------------- | ------- |
| `tender_id`          | Yes             | Which tender row                                               | An `id` from `tenders.csv` | `T001` |
| `supplier_register`  | Yes             | The company's state register number (улсын бүртгэлийн дугаар) | Exactly 7 digits. **Never** a person's register number | `0000001` |
| `supplier_name`      | Yes             | Company name as in the document                                | Text                    | ЖИШЭЭ Барилга ХХК |
| `price`              | No              | Bid price                                                      | Number                  | `298,000,000` |
| `price_unit`         | If `price`      | Unit                                                           | `MNT`, `THOUSAND_MNT`, `MILLION_MNT` | `MNT` |
| `evaluation_status`  | Yes             | What the evaluation decided about this bid                     | `VALID` (шаардлага хангасан), `ELIMINATED` (татгалзсан), `UNKNOWN` (the document does not say) | `VALID` |
| `is_winner`          | No              | Did this bid win? Blank counts as FALSE                        | `TRUE` / `FALSE`        | `TRUE` |
| `comment`            | No              | For example the reason for elimination, as in the document     | Text                    | ЖИШЭЭ: туршлагын шаардлага хангаагүй |
| `source_document_id` | Yes             | Usually the evaluation report                                  | An `id` from `source_documents.csv` | `D005` |

## `contracts.csv`

Contracts signed for a project. **One row per contract.**

| Column                         | Required                | What to enter                                                     | Allowed values / format | Example |
| ------------------------------ | ----------------------- | ----------------------------------------------------------------- | ----------------------- | ------- |
| `project_id`                   | Yes                     | Which project                                                     | An `id` from `projects.csv` | `P001` |
| `tender_id`                    | No                      | The tender the contract came from. Blank if unknown               | An `id` from `tenders.csv` (same project, not `REJECTED`) | `T001` |
| `supplier_register`            | Yes                     | Contractor's company register number                              | Exactly 7 digits        | `0000001` |
| `supplier_name`                | Yes                     | Contractor's company name                                         | Text                    | ЖИШЭЭ Барилга ХХК |
| `amount`                       | Yes                     | Contract amount                                                   | Number                  | `298,000,000` |
| `amount_unit`                  | Yes                     | Unit                                                              | `MNT`, `THOUSAND_MNT`, `MILLION_MNT` | `MNT` |
| `signed_at`                    | No                      | Date signed                                                       | `YYYY-MM-DD`            | `2026-04-20` |
| `start_date`                   | No                      | Work start date in the contract                                   | `YYYY-MM-DD`            | `2026-05-01` |
| `end_date`                     | No                      | **Original** completion date in the contract                      | `YYYY-MM-DD`            | `2026-08-31` |
| `extended_end_date`            | No                      | New completion date if the deadline was extended; if extended several times, the latest one. Blank if never extended | `YYYY-MM-DD`, later than `end_date` | `2026-10-15` |
| `extension_source_document_id` | If `extended_end_date`  | The document that extended it (usually a contract amendment)      | An `id` from `source_documents.csv` | `D013` |
| `handed_over_at`               | No                      | Date the finished work was handed over / accepted. Blank if no document shows it | `YYYY-MM-DD` | `2026-10-28` |
| `handover_source_document_id`  | If `handed_over_at`     | The document that records the handover (usually the acceptance act) | An `id` from `source_documents.csv` | `D008` |
| `source_document_id`           | Yes                     | The contract itself                                               | An `id` from `source_documents.csv` | `D006` |
| `source_page`                  | No                      | Page in the contract                                              | Whole number            | `1` |

## `progress_reports.csv`

Reported progress of the work. **One row per report**, and at most one per
project per date.

| Column               | Required | What to enter                                       | Allowed values / format       | Example |
| -------------------- | -------- | --------------------------------------------------- | ----------------------------- | ------- |
| `project_id`         | Yes      | Which project                                       | An `id` from `projects.csv`   | `P003` |
| `report_date`        | Yes      | Date the progress was reported                      | `YYYY-MM-DD`                  | `2026-10-31` |
| `percent`            | Yes      | Progress as given in the report                     | 0–100; `70`, `87.5` or `70%`  | `70` |
| `note`               | No       | Short note from the report                          | Text                          | ЖИШЭЭ: дотор заслын ажил үргэлжилж байна |
| `source_document_id` | Yes      | The report                                          | An `id` from `source_documents.csv` | `D015` |
| `source_page`        | No       | Page number                                         | Whole number                  | `2` |

---

## What the import checks

Besides the formats above, the import refuses the whole upload (and changes
nothing) if any of these is true:

- An ID, code or slug is used twice in its tab.
- A row refers to an ID that does not exist in the tab it points to
  (for example a `project_id` that is not in `projects.csv`).
- A project has no row in `budget_lines.csv`.
- A bid is marked `is_winner` = TRUE but its `evaluation_status` is not
  `VALID`, or a tender has more than one winning bid.
- The same company has two bids on the same tender.
- A tender is marked `COMPLETE` but `reported_bidder_count` is blank or
  differs from the number of its rows in `bids.csv`; or a tender has more
  rows in `bids.csv` than its `reported_bidder_count`.
- A contract's `tender_id` points to a tender of a different project, or to
  a `REJECTED` tender.
- A project has two progress reports with the same `report_date`.
- Dates are in an impossible order (for example `end_date` before
  `start_date`, or `retrieved_at` before `published_at`).
- A register number looks like an individual's, not a company's.

## Reading an error message

```
budget_lines.csv row 5, amount: use a dot for decimals, e.g. 1250.5; commas are only for thousands (got "158,5")
tenders.csv row 3, reported_bidder_count: is required when bid_list_status is COMPLETE: how many bids does the source document say were submitted?
contracts.csv row 2, tender_id: "t001" does not match any id in tenders.csv (did you mean "T001"?)
```

Each line is: **file**, **row number** in the sheet, **column**, and what to
fix. Fix every listed problem and download the files again; nothing is
loaded until there are no problems left.
