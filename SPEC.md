# Tenderly — build spec

You are building "Tenderly" (repo: `tenderly`), a public, read-only civic
web app for an anti-corruption hackathon in Mongolia. For each project funded
by a local budget, it shows one page tracing the
money: budget approved → tender → contract → progress. Every fact links to its
source document, and rule-based signals point out things worth checking.
Signals are prompts to check, never proof of wrongdoing.

The scope is national: the site opens on a map of the 21 aimags and the
capital. Data arrives one place at a time. So far the data model, the import
and every page under the map cover the district budgets of Ulaanbaatar only
(Bayanzurkh first; the other eight districts as their data arrives); see
"Pages" for what an aimag still needs.

Beyond the two pages of Steps 1–4, the site now has supplier pages, a khoroo
map, a methodology page, a data-coverage page, a per-project JSON download,
five more signals, articles and the national home (see "Signals" and
"Pages"). They follow every rule in
this spec: sources on every fact, REJECTED rows nowhere, signals as prompts
to check. The one AI feature is the assistant (see "Assistant"); nothing
else on the site is generated.

Before writing code: read this whole spec, propose a short plan, list any
schema changes you would make and why, and ask me about anything ambiguous.
Then do Step 1 only (see "Order of work").

The data model must fit the real Google Sheet a non-technical teammate fills
in by hand. Prefer a schema that is easy to fill in correctly over one that is
elegant.

## Stack

- Next.js (App Router, TypeScript strict), Tailwind, Prisma, PostgreSQL, zod,
  vitest, pnpm. One app, no separate backend.
- No auth, no user tables, no admin UI, no cron/queues, no map or chart
  library. The one thing a reader can write is a report about a project
  (see "Citizen reports"); it is anonymous and reviewed from the command
  line. No AI features other than the assistant (see "Assistant"), which
  uses the Anthropic SDK and is off unless `ANTHROPIC_API_KEY` is set.
- Rendering: dynamic server rendering for now. `pnpm build` must succeed with
  no reachable PostgreSQL database; verify this and document the actual
  rendering behaviour in README.md.
- Keep every page compatible with static generation (data access only in
  server components, nothing request-specific). Do not enable static
  generation or ISR until I approve it; we plan to switch before the demo.
- All UI copy in Mongolian (Cyrillic). Code, comments, commits in English.

## Data model (Prisma)

Money is BigInt in MNT (tugrik). Companies only: never store data about
private individuals. A reader's report (CitizenReport) carries no name or
contact, and its text is never shown.

The sheet side of this model (tabs, columns, export rules) is the
PM–developer contract in `docs/sheets.md`; `data/template/` holds each tab as
downloaded and is the source of truth for column names. Every amount is
stored as `*Mnt` (normalized) plus its unit and the cell text as typed. Every
row may carry the PM's `notes?` (internal, never shown as a fact).

- **AdminUnit**: code (PK, official territorial code), name,
  level (DISTRICT | KHOROO), parentCode?. Reference data; the source of the
  code list is documented once in README.md, not per row. The two levels are
  the capital's; an aimag's soums and bags have none yet.
- **SourceDocument**: id, url, archiveUrl?, publisher, title,
  docType (BUDGET_RESOLUTION | TENDER_NOTICE | TENDER_RESULT | CONTRACT |
  PROGRESS_REPORT | OTHER), publishedAt?, retrievedAt, note?. filePath? and
  sha256? are not in the sheet; they are reserved for an archiving script.
- **Project**: id (the PM's stable ID, e.g. `BZD-2026-001`), slug (unique; the
  lower-cased id, e.g. `bzd-2026-001`, so renaming a project never changes its
  URL), name, adminUnitCode? (blank until the official khoroo codes are
  entered), fiscalYear, lat?, lng?, locationNote? (how the
  coordinates were determined), tenderSearchStatus, contractSearchStatus,
  progressSearchStatus (NOT_SEARCHED | SEARCHED_NOT_FOUND | FOUND),
  sourceDocumentId? (document for the name). A project's name and location
  come from its own sourceDocumentId or from a budget line that is not
  REJECTED.
- **BudgetLine**: projectId, kind (APPROVED | AMENDED),
  amountScope (TOTAL_COST | YEAR_ALLOCATION),
  budgetLevel (DISTRICT | CAPITAL | STATE | AIMAG | SOUM), amountMnt, amountUnit, amountText,
  originalAmountText? (the document's own wording), resolutionNo, decidedAt,
  sourceDocumentId, sourcePage?,
  verificationStatus (VERIFIED | UNVERIFIED | REJECTED)
- **Tender**: id (the PM's stable ID; tenderCode is not a key because lots and
  re-announcements repeat it), projectId, tenderCode?, invitationId?,
  procuringEntity, method? (text as written in the source),
  budgetAmountMnt?, publishedAt?, openedAt?,
  status (OPEN | AWARDED | CANCELLED | UNKNOWN),
  matchMethod (CODE | NAME | MANUAL),
  verificationStatus (VERIFIED | UNVERIFIED | REJECTED), verifiedAt?,
  linkNote? (required for NAME and MANUAL),
  bidListStatus (COMPLETE | PARTIAL | UNKNOWN),
  reportedBidderCount?, sourceDocumentId
- **Bid**: tenderId, supplierRegister? (blank when the source gives the
  company name only), registerSourceDocumentId? (see "Supplier identity"),
  supplierName, priceMnt?,
  evaluationStatus (VALID | ELIMINATED | UNKNOWN), isWinner (boolean),
  comment?, sourceDocumentId
- **Contract** (the sheet's 20-column Contracts tab, listed in
  `docs/sheets.md`): projectId, tenderId?, supplierRegister?,
  registerSourceDocumentId?, supplierName,
  amountMnt, signedAt?, startDate?, endDate?, extendedEndDate?,
  amendmentSourceDocumentId? + amendmentSourcePage? (the amendment that set
  extendedEndDate), handedOverAt?, handoverSourceDocumentId? +
  handoverSourcePage? (the act that records handedOverAt), sourceDocumentId +
  sourcePage? (the contract itself),
  verificationStatus (VERIFIED | UNVERIFIED | REJECTED)
- **ProgressReport**: projectId, reportDate, percent, note?, sourceDocumentId,
  sourcePage?, verificationStatus (VERIFIED | UNVERIFIED | REJECTED).
  Every row we have is **financial execution**, not physical progress:
  percent = this year's cumulative financing / this year's budget, from the
  district's monthly Shilen Dans report. 100 means the year's money was paid
  out, not that the work is finished.
- **Signal**: projectId, ruleId, ruleVersion, category (DATA_GAP | ATTENTION),
  status (FIRED | NOT_FIRED | NOT_COMPUTABLE), inputs (Json: the values used,
  the NOT_COMPUTABLE reason, and the evidence rows with their source
  documents), basedOnUnverified, unverifiedSourceIds, computedAt
- **ProjectRiskIndex**: projectId, value, level, coverage, coveredCount,
  liveCount (the indicators that apply: 14 less those marked Х),
  liftedByCritical, fingerprint, computedAt. The risk index as
  the import computed it, replaced with every import. Kept only so the next
  import can tell whether a level moved; pages recompute the index from the
  signals they show and never read this table.
- **ImportRun**: id, ranAt, asOfDate, sourceDir. Keep only the latest
  successful run.
- **ImportChange**: importedAt, asOfDate, kind, projectId, projectName,
  districtCode, ref, amountMnt. One entry of the "what's new" list. The only
  table an import adds to instead of replacing; projectId is not a foreign
  key, because the project may be gone after a later import.
- **CitizenReport**: projectId, issue, text?, status (NEW | REVIEWED |
  REJECTED), createdAt, senderDay. What a reader sent through the form on a
  project page. Not sheet data: an import never reads or clears it, and
  projectId is not a foreign key, because an import deletes and recreates
  every project. `issue` is a key of the catalogue in
  `src/lib/reports/issues.ts`; `senderDay` is a keyed hash of the sender's
  address and the day, kept only to cap reports per sender per day.

## Source provenance

- Every displayed factual claim must be traceable to a SourceDocument.
- BudgetLine, Tender, Bid, Contract and ProgressReport rows each require a
  sourceDocumentId.
- Manually entered information is never shown as verified without a
  documented source.
- Never fabricate documents, URLs, dates, amounts, or project facts.
- Show an archived-copy link only when archiveUrl exists.
- A contract's extension and handover each cite their own document; an
  extendedEndDate or handedOverAt without one is rejected at import.
- Rows with verificationStatus REJECTED (tenders, budget lines, contracts,
  progress reports) are kept for internal checking only: they are excluded
  from every total, timeline and signal, and never shown as evidence.
  UNVERIFIED rows are kept and shown, clearly marked "Баталгаажаагүй", and
  count in signals, flagged (see "Signals").
- A blank cell is never filled in or inferred, by the importer or the
  signals (e.g. no startDate from signedAt, no bidder count from Bid rows).
- Distinguish missing data from a verified negative finding, in the data
  model and in the UI. A project's search statuses record what was looked
  for; SEARCHED_NOT_FOUND is a data-quality note, never evidence of
  wrongdoing.

## Budget rules

- Ignore REJECTED budget lines.
- Resolve the effective budget separately for each combination of
  (amountScope, budgetLevel): the latest AMENDED line by decidedAt, else the
  APPROVED line.
- Never sum APPROVED and AMENDED lines. Never compare or mix TOTAL_COST and
  YEAR_ALLOCATION amounts.
- When a project has lines at more than one budgetLevel, show each level
  separately and do not add them together automatically.
- If two lines in the same (scope, level) share a decidedAt and disagree, the
  budget is unresolved: show "Тодорхойгүй" rather than picking one.
- Projects with an unresolved budget are excluded from totals; show how many
  were excluded.
- Document the selection algorithm and its assumptions in README.md.

## Import (`scripts/import.ts`, run as `pnpm run import <dir>`)

(`pnpm import` is a built-in pnpm command and never reaches the script.)

- Reads one CSV per table from `<dir>`: admin_units, source_documents,
  projects, budget_lines, tenders, bids, contracts, progress_reports. Each is
  the sheet tab downloaded from Google Sheets as is: rows 1–4 and 6 are
  ignored, row 5 is the header, rows whose own ID starts with "ЖИШЭЭ" are the
  sheet's examples and are skipped, and real data starts on row 8. Error row
  numbers are sheet row numbers.
- Validates ALL files with zod before touching the database. On error: print
  file, row number, field, reason; exit non-zero; change nothing.
- Validation includes cross-row rules: a bid with isWinner = true must have
  evaluationStatus VALID; foreign keys must resolve.
- Replaces all tables in a single transaction (atomic, idempotent full
  reload). A failed import must leave the previous successful dataset intact.
- Amount columns (amount, budget_amount, price, contract_amount) come with
  a unit column (MNT | THOUSAND_MNT | MILLION_MNT); normalize to MNT and keep
  the original text.
- Records the ImportRun; asOfDate defaults to today, overridable with
  `--as-of=YYYY-MM-DD`. Import and signal generation use the same asOfDate.
- After loading, runs the signal rules and writes Signal rows (Step 2).
- Then compares the public data (REJECTED rows left out) and the signals with
  what the previous import left, and appends the differences to ImportChange
  in the same transaction. Rows are matched by what they say, since generated
  IDs change with every import; only additions, a new handover date, a
  signal's FIRED status changing under the same rule version and a risk
  level changing under the same index fingerprint are entries. The
  fingerprint covers the scoring rules and their versions, the weights, the
  bands and the coverage floor, so adding an indicator never fills the list
  with levels that moved while the data stood still.
- Safety: when NODE_ENV=production, refuse to run without
  `--allow-production`, and always refuse a directory named `sample`.
  Refuse an import with no projects (it would empty the site) unless
  `--allow-empty`.
- `data/sheets/` = real data exported from our Google Sheet.
  `data/sample/` = 3 fictional projects you create for development, every
  name prefixed "ЖИШЭЭ", laid out like a sheet download (IDs start with
  `SAMPLE-` so they are not skipped as examples), designed to exercise
  different states (complete chain, missing tender, incomplete bid list,
  extended contract).
  Never mix the two; never invent values in `data/sheets`.
- `docs/sheets.md` is the PM–developer contract for the sheet export (in
  Mongolian). Column names come from `data/template/`, the sheet's tabs as
  downloaded; a test keeps the importer's columns equal to it.

## Signals (`src/lib/signals`, pure functions, unit-tested)

Each rule returns FIRED | NOT_FIRED | NOT_COMPUTABLE plus the inputs it used.
A FIRED result may carry a score of 0.5 where the team's indicator workbook
gives that indicator a middle condition; see "Risk index" below.
Thresholds live in one config file. "Today" is ImportRun.asOfDate, never the
system clock. Never infer the number of bidders from imported Bid rows alone.
"Latest progress report" always means the one with the greatest reportDate.

- **REJECTED** rows (tenders with their bids, budget lines, contracts,
  progress reports) are removed before any rule runs.
- **UNVERIFIED and VERIFIED** rows both count. A FIRED or NOT_FIRED result
  that rests on UNVERIFIED rows (leaving them out would change the status)
  carries `basedOnUnverified: true` and the source documents of those rows;
  the page shows "баталгаажаагүй өгөгдөл дээр суурилсан" next to it, with
  the source link. NOT_COMPUTABLE results are never flagged.
- **No rule reads the progress percent as completion.** Our progress rows
  are financial execution; no signal may treat percent as physical
  completion. Rules see only whether any money had been paid (percent > 0),
  and only possibly-overdue uses that, for a supporting fact.
- Completeness rules are never relaxed to make a rule computable.
- A project with several tenders or contracts is evaluated per item and
  combined: any FIRED → FIRED; else any NOT_COMPUTABLE → NOT_COMPUTABLE;
  else NOT_FIRED.

1. **tender-unverified** (DATA_GAP): the project has a budget line but no
   tender with verificationStatus VERIFIED. NOT_COMPUTABLE if the project
   has no budget line.
2. **progress-stale** (DATA_GAP): a contract exists with startDate <= asOfDate
   AND no handedOverAt AND the latest progress report is missing or older
   than 90 days before asOfDate. Uses reportDate only, never percent.
   NOT_COMPUTABLE if there is no contract or no startDate (work may not have
   started).
3. **weak-competition-near-budget** (ATTENTION): bidListStatus is COMPLETE AND
   exactly one bid has evaluationStatus VALID AND
   contract.amountMnt / tender.budgetAmountMnt >= 0.98. UNKNOWN bids never
   count as valid; zero valid bids does not fire. NOT_COMPUTABLE if
   bidListStatus is not COMPLETE, the contract or tender budget is missing,
   or the tender has more than one contract or an ambiguous contract link.
4. **possibly-overdue** (DATA_GAP; the ID is internal and never shown):
   (extendedEndDate ?? endDate) < asOfDate AND no handedOverAt.
   NOT_COMPUTABLE if there is no contract or the end date is missing (e.g.
   the contracts taken from the Shilen Dans report). The only evidence is a
   missing handover document, so it is a data gap, never ATTENTION. Message:
   "Гэрээний хугацаа дууссан, хүлээлцсэн баримт олдоогүй". It never says or
   implies the work is late or unfinished. Its status never depends on
   progress (the original "latest percent < 100" condition was dropped).
   Supporting fact, shown in the detail and never changing status or
   category: "гэрээний хугацаа дууссанаас хойш санхүүжилт олгогдсон", with the
   report date and its source, when a progress report proves money was paid
   after the (extended) end date: something was paid (percent > 0) and the
   report's calendar year began after the end date (percent is that year's
   cumulative total, so a report later in the same year proves nothing).

Rules 5–8 were added after Step 4. All are ATTENTION, per tender or per
contract, combined per project like the others.

5. **short-bidding-window**: fewer working days (Monday to Friday; public
   holidays are not excluded) from tender.publishedAt to tender.openedAt
   than the minimum for the tender's procurement method,
   `minBiddingWorkingDays`: 14 for "Нээлттэй тендер шалгаруулалтын арга",
   20 for "Нээлттэй тендер шалгаруулалтын журам", 5 for "Харьцуулалтын
   арга". Each sits one working day under what the law and the data show,
   because sources differ on whether the day of publication counts.
   NOT_COMPUTABLE if there is no tender, a date is missing, openedAt is
   before publishedAt (a data error, not a short window), the method is
   not recorded, or the method has no minimum (for example the exceptional
   procedure). The legal minimums were taken from a secondary summary and
   the data, not checked against the law's text.
6. **contract-above-tender-budget**: contract.amountMnt >
   tender.budgetAmountMnt for the tender the contract names. Equal does not
   fire. NOT_COMPUTABLE if there is no contract, the contract has no usable
   tender link, the tender budget is missing, or the tender has more than one
   contract (they may be lots).
7. **contract-before-tender-opening**: contract.signedAt < tender.openedAt
   for the tender the contract names. NOT_COMPUTABLE under the same link
   conditions as rule 6, or when either date is missing. When fired, the page
   adds that the link or a date may be wrong.
8. **winner-not-lowest-bid**: bidListStatus is COMPLETE AND exactly one bid
   isWinner AND some VALID bid has a lower price. Only VALID bids are
   compared. NOT_COMPUTABLE if the list is not COMPLETE, there is no winner or
   more than one, or the winner or any VALID bid has no price. When fired, the
   page adds that the lowest price is not always the award criterion.

Rule 9 is per supplier, not per project, and is **not stored as a Signal
row**: the supplier page computes it from the contracts it shows
(`src/lib/signals/supplier-rules.ts`). Home-page signal totals and filters do
not include it.

9. **repeat-winner** (ATTENTION): the supplier holds contracts on at least
   `repeatWinnerMinProjects` (2) projects AND their amount is at least
   `repeatWinnerSharePercent` (10) % of the amount of all recorded contracts.
   The share is of the contracts recorded here, not of every contract the
   district signed, and the card says so. NOT_COMPUTABLE if fewer than
   `repeatWinnerMinContracts` (10) contracts are recorded, the supplier has no
   contract, or a NOT_FIRED would become FIRED if look-alike names were one
   company. REJECTED contracts are ignored; a result that changes without the
   UNVERIFIED ones is flagged like any other signal.

**Supplier identity.** A supplier is the bid and contract rows sharing a
supplierRegister, or, where no row gives one, the rows spelling supplierName
the same way, case and spacing aside. A name-only match is said to be one on
the page. Rows are never merged across the two kinds, and a legal-form word
("ХХК") is never dropped to make two names equal: such look-alikes are
listed for each other, not merged.

A supplierRegister comes either from the row's own document or, when no
document gives it, from a record of the state registry found by the
company's exact name: registerSourceDocumentId then names that record's
SourceDocument. The second kind is a match by name. It is entered only when
the search returns exactly one legal entity with that name, never guessed
between several, and every place that shows the number says it was matched
by name and links the record. A supplier's register counts as matched by
name until at least one of its rows' own documents gives it. The importer
never looks a register up itself.

The thresholds of rules 5 and 9 are defaults that have not been agreed with
the PM. Changing a threshold needs a re-import for stored rules.

## Pages (Step 3)

Scope: the country (`/`), the capital (`/aimag/ulaanbaatar` and the bare
list pages), an aimag (`/aimag/[slug]/…`) and a district (`/duureg/[slug]/…`).
A district or an aimag has pages once it has projects; an aimag's are the
district pages' components, with soums (read from project names) in place of
the khoroo map.

An aimag without data follows the rule for every blank: nothing is filled in
or inferred. The map names it, says "Өгөгдөл ороогүй" and links nowhere, its
project count is 0, and its address is a 404.

Not built: a soum level in AdminUnit and in the addresses, and soum maps.

- `/` : national home. One-sentence explanation; headline figures (total
  budgeted cost of one budget level, never levels added together; projects;
  suppliers; projects with a step missing); the map of the 21 aimags and the
  capital as inline SVG, with a panel for the selected one (project count,
  total budgeted cost per budget level, its districts with data, a link to
  its overview) and a list to choose from without the map; the largest
  projects; the newest articles; how to use the site. The outlines are a
  simplified general set (`src/lib/geo/README.md`) and are labelled so.
- `/aimag/ulaanbaatar` : the capital's overview. The nine districts on a map
  or as cards, those with data linking to their overview; the largest
  projects; the four money-trail steps; the newest articles.
- `/duureg/[slug]` : district overview. Totals (projects, total effective
  TOTAL_COST budget, total of non-rejected contracts, projects with a FIRED
  ATTENTION signal); per-step
  counts of projects with data; a preview of the khoroo map; the largest
  projects and suppliers. The map is its own page.
- `/tusul`, `/duureg/[slug]/tusul` : project list with a district filter (city-wide) or a khoroo filter (in a district) and a sort by number or
  total cost. A project's khoroo is its adminUnitCode; while the sheet has
  none, the khoroo numbers read from its name (as on the map), and the page
  says so. Projects with neither are listed under "Тодорхойгүй".
- `/tusul/[slug]` : project header; a 4-step timeline (Төсөв, Тендер, Гэрээ,
  Санхүүжилтийн гүйцэтгэл). Each step shows its facts, source link,
  archived-copy link if any, retrievedAt, and a state badge: "Баталгаажсан",
  "Баталгаажаагүй холбоос", or "Мэдээлэл дутуу". A step without data shows
  the project's search status for it. The fourth step is never called "Явц"
  or "ажлын гүйцэтгэл", and its percent is never shown as "N% дууссан": it
  is the share of this year's budget paid out, always with its reportDate.
  Below: signals grouped as "Мэдээлэл дутуу" and "Анхаарал шаардсан", each
  with its formula and actual inputs (e.g.
  "298,000,000 / 300,000,000 = 99.3% ≥ 98%") and the text
  "Энэ нь зөрчлийн нотолгоо биш, шалгах шаардлагатай үзүүлэлт."
  NOT_COMPUTABLE signals are shown as "Тооцох боломжгүй" with the reason.
  Signal wording lives in `src/lib/signals/messages.ts`.
  A signal with basedOnUnverified shows "баталгаажаагүй өгөгдөл дээр
  суурилсан" next to it, linking the source documents in
  unverifiedSourceIds.
- Every FIRED signal card has an "Энэ талаар лавлах" disclosure: a
  request-for-information letter built from the signal's wording, inputs and
  sources (`src/lib/signals/inquiry.ts`) with a copy button. Nothing is sent.
  The letter asks for an explanation and documents, carries the disclaimer
  and never states or implies a violation. The addressee is a placeholder.
- `/tusul/[slug]/data.json` : the project page's data as a JSON download,
  linked from the page. Same rules as the page: no REJECTED row, UNVERIFIED
  rows keep their status. Amounts are whole tögrög as strings; financing is
  named as the share of the year's budget paid, never progress.
- `/niiluulegch`, `/duureg/[slug]/niiluulegch` : every supplier named in a contract or a bid, largest
  contract total first, those named only in bids on a second tab. `/niiluulegch/[slug]` : one supplier's contracts and
  bids with their sources, the repeat-winner signal, and look-alike names.
  Supplier names on a project page link here.
- `/gazriin-zurag` : the capital's nine districts as a schematic grid (their outlines are drawn on the capital's overview).
- `/duureg/[slug]/gazriin-zurag` : the district's khoroos drawn as inline SVG, shaded by
  the number of projects naming them, or as a grid of numbered tiles (a switch
  chooses); selecting one lists its projects beside the picker, and every
  khoroo's list is also further down the page. While the sheet has no khoroo codes or coordinates, a project's
  khoroo is read from its name; this is the one place a value is read from
  free text, the page says so, and no signal, total or filter uses it.
  Projects whose name has no khoroo are listed separately. The outlines are an
  unofficial third-party file (`src/lib/geo/README.md`) and are labelled so.
  Switch to adminUnitCode once the sheet has it.
- `/argachlal` : methodology. Every rule's firing condition with its
  thresholds read from `config.ts`, when it cannot be computed, and the
  closest indicator in Cardinal (the Open Contracting Partnership's red-flag
  library), or a plain statement that there is none. A rule is mapped only to
  an indicator that measures the same or a clearly stated nearby thing.
- `/shinechlel`, `/duureg/[slug]/shinechlel` : what's new. The ImportChange
  entries of the last 20 imports that changed something, newest first,
  grouped by project; a project is linked only while it still has a page.
  The notice bar's data date links here. "Recorded" means the day the row
  reached the site, not the day the document was issued, and the page says so.
- `/dutuu`, `/duureg/[slug]/dutuu` : the gap queue. One row per project with
  something missing, largest effective TOTAL_COST first, unresolved or
  missing budgets last: the steps with no rows (tender, contract, financing)
  with their search status, the tenders whose bidListStatus is not COMPLETE,
  the number of contracts with no handedOverAt, and a count of UNVERIFIED
  rows (a count on the row, never entries of their own). REJECTED rows are
  not counted. A gap is missing data and is worded as "not recorded" or "not
  searched": never as a finding, and never as something that was not done.
  When `SUBMIT_FORM_URL` is set, each gap, and each step without data on a
  project page, links to the team's Google Form prefilled with the project
  ID and the missing item. The site stores and sends nothing; the reader
  sends the form, and nothing sent is shown until the team has entered it in
  the sheet with its source.
- `/burdel` : data coverage. Counts, per project, of each money-trail step;
  per tender, contract and bid, of the fields the signals need; per stored
  rule, of FIRED / NOT_FIRED / NOT_COMPUTABLE. REJECTED rows are not counted
  and a blank is never presented as a negative finding.
- `/posts`, `/posts/[slug]` : articles written from the site's data, the one
  part that does not come from the import (README.md, "Articles").
- Shared header/footer; the footer shows the data as-of date and the same
  disclaimer. A bar above the header shows the data's date and time and the
  scope switcher: the country (on the national home), the city or one
  district. Clean, readable, mobile-first; no component library needed.

## Citizen reports

Any reader can tell the team about a problem with a project, from the
"Иргэний санал, гомдол" section of its page. No account, no name, no
contact.

- **The form** (`src/components/report-form.tsx`). The reader picks one
  issue from the catalogue (`src/lib/reports/issues.ts`) and may add up to
  1,000 characters. Picking an issue fills the text box with a starter
  sentence they can send as it is or change; "Бусад" needs their own words.
- **Suggestions.** The whole catalogue is always offered. Its order comes
  from the project: an issue that one of the project's FIRED signals points
  at first, then one that fits its stage (budget only, at tender, under
  contract, handed over), then the rest; "Бусад" last. A suggestion is a
  head start, never a finding, and a starter sentence never names a company
  or states a violation.
- **Storing** (`src/lib/reports/action.ts`, a server action; `store.ts`).
  A report is stored as NEW. The site's only write path.
- **Keeping scripts out**, without a login or a puzzle: a hidden field
  people never see, a minimum time between the form appearing and being
  sent, one report per sender per project per issue per day, and five
  reports per sender per day. A report that looks automated is answered
  like a success and stored nowhere. The sender's address is never stored,
  only a keyed hash of it with the date (`REPORT_HASH_KEY`, else
  `DATABASE_URL`, as the key).
- **Review** (`pnpm run reports`). The team reads NEW reports and accepts or
  rejects each. There is no admin page.
- **What the page shows.** Per issue, the number of REVIEWED reports, with
  the note that a reader's report is not evidence of a violation. Never a
  report's text, never NEW or REJECTED ones, and nothing when there are
  none. Reports feed no signal, no risk index, no export and no assistant
  answer.
- **`/medeelel`** ("Иргэдийн мэдээлэл", the last of the data tabs). The same
  counts for every project at once: one row per project with a REVIEWED
  report, the most reported first, each linking to that project's section.
  Above them, how many projects and reports, and the issue named most. One
  page for the whole site, with no district version; a report whose project
  is no longer on the site is not listed. The same rules hold: counts only,
  never the text, and the note that a report is not evidence.

## Assistant

A panel on every page ("Өгөгдлөөс асуух") where a reader asks about the data
in plain Mongolian. `POST /asuult` (`src/app/asuult/route.ts`,
`src/lib/chat/`). It follows every rule above, and these:

- It answers only from the database, through six fixed read-only lookups
  that wrap the queries the pages use (`src/lib/data/queries.ts`), so
  REJECTED rows are never in an answer and a new import is in the next one.
  The model gets no query language and no write access.
- Every count, total and ranking is computed in code
  (`src/lib/chat/answers.ts`); the model words the result and never adds up
  amounts itself.
- The links under an answer are the pages and source documents the lookups
  read. They are produced from database rows, never written by the model,
  and the answer text is shown as plain text.
- Its instructions (`src/lib/chat/prompt.ts`) restate the site's rules: a
  blank is never a negative finding; signals are prompts to check, with the
  disclaimer whenever one is mentioned; the financing percentage is never
  progress; UNVERIFIED data is named as such; budget levels are never added
  together. It declines questions that are not about the site's data.
- Nothing about a reader is stored: the browser holds the conversation and
  sends it with each question, and the server logs token counts only.
- The panel says the answer is AI-generated and may be wrong.
- Bounded cost: a question of at most 500 characters, 12 earlier messages,
  6 requests to the model per question, 20 rows per lookup. The spending
  limit itself is set on the API key, outside the code.
- Off by default: without `ANTHROPIC_API_KEY` the panel is not rendered and
  the route answers 404.

## Risk index

The team's workbook ("Tenderly – Авлигын эрсдэлийн индекс (CRI)") is the
agreed list of what to look for. Its sheet `Үндсэн индекс (14)` defines the
index: 14 core indicators, each with a code (Ү1 to Ү14), a weight of 2 or 3,
a score-1 condition and sometimes a score-0.5 one.
`src/lib/signals/core.ts` holds the 14 and the rules behind each;
`src/lib/signals/score.ts` computes the index:

    index    = 100 × Σ(weight × score) ÷ Σ(weight of the scored indicators)
    coverage = Σ(weight of the scored) ÷ Σ(weight of all that are not Х)

The workbook's full list of 55 indicators (`catalogue.ts`) stays on
`/ersdel` as the detailed catalogue and no longer enters the number.

This is **not** the "AI-generated scores" that "Out of scope" forbids: every
number comes from a published rule with published weights, the inputs are
shown beside it, and a reader can recompute it by hand. It stays a prompt to
check, and the same disclaimer applies.

The guards, in the code and on the page:

- an indicator with no data is blank, never 0, and blanks are left out of
  the maths;
- an indicator whose step does not exist for the project is Х ("not
  applicable") and leaves the coverage denominator. Х is only given where
  the step was looked for and not found, or cannot exist (one bid): an
  unsearched step is blank;
- an indicator about a missing record fires only on `SEARCHED_NOT_FOUND`;
- coverage is shown beside the index, always; below 50% of the applicable
  weight, or on fewer than three scored indicators, the index is withheld;
- Ү11 or Ү12 scoring 1 lifts the level to at least "Өндөр", whether or not
  the number is shown.

Where the site departs from the workbook's wording, `core.ts` says so in the
indicator's `note`, the page prints it, and the README lists the reasons.

Adding a rule to a core indicator means adding it to `core.ts` and testing
it in all its statuses, including "not applicable" where it has one.
Changing a weight, a cap or a rule version changes the stored index's
fingerprint, so levels are not compared across the change.

An indicator that needs a whole new tab gets it as an **optional** tab
(`OPTIONAL_TABLES`), read as a tab with no rows when the sheet has not got
it. Two exist: `Complaints` and `Blacklist`.

Indicators that would record **named individuals** are not built. The data
model holds nothing about private individuals, and the importer rejects a
personal register number outright; D1.3, D2.1, D2.4 and D2.5 stay
`needs-data` with that reason on the page until the team decides otherwise.

An indicator that needs a new column gets it as an **optional** column
(`OPTIONAL_COLUMNS`), never a required one: the sheet is filled in by hand
over weeks, and a required column would break every import until the last
row is done. A blank cell in such a column is "not known", so the rule
returns NOT_COMPUTABLE; it must never read a blank as "did not happen".
`data/sample` is updated at the same time so the new rule has data to run
on, and `data/template/README.md` records that the live sheet does not have
the column yet.

The same holds for a count or a yes/no column: `0` and `FALSE` are findings
("checked, none"), so the cell is a number or a TRUE/FALSE dropdown that may
be blank, never a checkbox, and blank is NOT_COMPUTABLE. Where "not found"
is itself the indicator (G1.4), the column is a search status and only
`SEARCHED_NOT_FOUND` may fire it.

## Out of scope (do not build)

Signals list page, CSV export, a map library or street tiles, document
archiving script, tender API fetcher, Telegram bot, sending anything on a
reader's behalf, AI-generated scores, rankings or summaries stored in the
data, and any assistant beyond the one described under "Assistant".

(The methodology page and a khoroo map were out of scope for Steps 1–4 and
were added afterwards; see "Pages".)

The gap queue's form link does not send anything on a reader's behalf: it
opens a form the reader fills in and sends. Reading the form's answers
automatically stays out of scope. The site's one write path is the report
form (see "Citizen reports"); showing a report's text, replies, attachments
and an admin page stay out of scope.

## Tests

Cover: CSV validation errors, the sheet layout (header row, example rows),
search statuses that contradict the rows, REJECTED rows, winner/evaluation
consistency, unit
normalization, effective budget with amendments, conflicting same-date
amendments, mixed budget scopes and levels, incomplete bid lists, zero valid
bids, tenders with multiple contracts, missing documents, contract
extensions, handed-over projects, projects not yet started, stale progress
reports, and all three signal statuses for every rule; UNVERIFIED rows
counted and flagged, REJECTED rows ignored, in every rule that reads them.

Also covered: supplier identity and grouping, the inquiry letter (every rule
has its own request; it carries the disclaimer and never accuses), the
methodology entries (one per rule, thresholds equal to `config.ts`), the
coverage counts, the JSON export (round-trips as plain JSON, exact amounts),
reading khoroo numbers from names, the gap queue (every kind of gap, the
sort, a project with nothing missing left out, wording that never accuses)
and the form link (off when unset, https only, exact prefill).

Citizen reports: the catalogue (unique keys, only signals a project can
have), the stage, the order of suggestions, validation (every refusal, the
two automation checks), the sender key, and, in the database, the daily
limits, counts of reviewed reports only, and a report surviving an import.

## Conventions

- Conventional commits (`feat(scope): …`), small commits. Do not add
  Co-Authored-By trailers or "Generated with" footers.
- README.md: what it is, how to run, data sources, rendering behaviour,
  budget selection algorithm, unresolved assumptions, and a section stating
  which code was written before the hackathon and which AI tools were used.
- `.env.example` with DATABASE_URL.

## Order of work

Do one step at a time. After each step, stop, summarize what you built and
how to verify it, and wait for me.

- **Step 1**: Prisma schema, migration, zod schemas, import script, sample
  data, `docs/sheets.md`, import tests.
  Done when: the migration applies, `pnpm test` passes, and
  `pnpm run import data/sample` loads all tables.
- **Step 2**: signal engine wired into the import, with unit tests.
  Done when: every rule is tested in all three statuses.
- **Step 3**: the two pages.
  Done when: `pnpm build` passes without a database and all sample projects
  render.
- **Step 4**: end-to-end check (import → signals → pages) and deployment
  notes.
- **After Step 4** (done): supplier pages and repeat-winner, rules 5–8, the
  inquiry letter, the methodology and data-coverage pages, the JSON download
  and the khoroo map; then articles, and the national home with the map of
  the aimags, the capital's overview moving to `/aimag/ulaanbaatar`.
