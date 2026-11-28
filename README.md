# Tenderly

Төсвөөс санхүүжилт хүртэлх мөнгөний мөр

A public, read-only civic web app that follows the money for projects
funded by local budgets in Mongolia: budget approved → tender → contract →
financing. Every fact links to its source document, and rule-based signals
point out things worth checking. Signals are prompts to check, never proof
of wrongdoing.

The site is national in scope: it opens on a map of the 21 aimags and the
capital, and a reader starts by choosing their own. Data is added one place
at a time. So far only Ulaanbaatar has pages, and of its nine districts
Bayanzurkh is the first with data; see "Scope" below for what is live and
what an aimag still needs.

Status: **Step 4 of 4** done: data model, import, signals, the two pages,
an end-to-end check (`pnpm e2e`) and deployment notes (below). Static
generation is still off, pending approval. Added since: supplier pages, a
khoroo map, methodology and data-coverage pages, a per-project JSON download,
an inquiry letter on fired signals, five more signals, an assistant that
answers questions from the data (SPEC.md), articles, the national home with
the map of the aimags, the 14-indicator risk index, citizen reports, a way
from the home page to the reader's own khoroo, and the project index and
supplier pages rebuilt to the v2 design.

[docs/features.mn.md](docs/features.mn.md) lists what the site does, in
Mongolian, for the team rather than for a developer.

## Scope

Three levels, from the country down:

| Level | Address | Today |
| ----- | ------- | ----- |
| Country | `/` | The national map: 21 aimags and the capital (`src/lib/provinces.ts`) |
| Capital | `/aimag/ulaanbaatar` | The city's own overview; `/tusul`, `/niiluulegch`, `/burdel`, `/dutuu`, `/shinechlel` and `/gazriin-zurag` are its lists, the nine districts together |
| Aimag | `/aimag/<slug>/…` | The 21 aimags; an aimag has pages once it has projects, so far none in the real data |
| District | `/duureg/<slug>/…` | Ulaanbaatar's nine districts; a district has pages once it has projects, so far Bayanzurkh (`bzd`) |

A project belongs to a district or to an aimag: both are "units"
(`src/lib/districts.ts`), each with a code its project IDs start with
(`BZD-2026-001`, `ARK-2026-001`). An aimag's pages are the district pages'
components given an aimag; its projects are grouped by soum, read from the
project name (`src/lib/soum.ts`), where a district's are drawn on its khoroo
map. Every database read names its scope (`src/lib/data/queries.ts`): one
unit, `"capital"` (the nine district codes) or `"all"`. The capital's pages
ask for `"capital"`, never "no filter", so an aimag's rows cannot reach them;
the footer's counts, search, a supplier's own page and the supplier signal are
country-wide.

On the map an aimag without data is named, says "Өгөгдөл ороогүй" and links
nowhere. Nothing about an aimag is invented to fill the map: its project
count is 0 until projects are imported for it.

What an aimag does not have yet:

- **A soum level.** `AdminUnit` has two levels, `DISTRICT` and `KHOROO`, and
  there are no soum outlines, so an aimag has no map page and a soum has no
  page of its own.
- **Organizer invitations.** `data/organizer/` holds the capital's district
  offices only, so an aimag's bidding network has no organizer layer.
- **Articles** are tagged by district only.

## Requirements

- Node.js ≥ 22.12, pnpm 11
- PostgreSQL (any recent version; developed on 18)

## Setup

```bash
pnpm install                 # also runs `prisma generate`
cp .env.example .env         # then set DATABASE_URL and TEST_DATABASE_URL
pnpm db:deploy               # apply migrations to DATABASE_URL
pnpm run import data/sheets  # or data/sample for the fictional projects
pnpm dev                     # http://localhost:3000
```

Production: `pnpm build` (needs no database) then `pnpm start`, with
`DATABASE_URL` set at run time.

Pages (UI copy in Mongolian):

Under the national home, all the data is Ulaanbaatar's. Every list page
exists at two scopes: city-wide
(`/tusul`, `/gazriin-zurag`, `/niiluulegch`, `/burdel`) and per district under
`/duureg/<slug>/…` (`bzd` for Баянзүрх; the nine districts are in
`src/lib/districts.ts`). The page bodies live in `src/components/pages/` and
take an optional district. A district has pages once projects are imported
for it; until then its address is a 404 and the city pages show it as
"Өгөгдөл ороогүй". The header's links follow the scope.

- `/` — the national home: what the site is, four figures (total budgeted
  cost, projects, suppliers, projects with a step missing), the way to the
  reader's own khoroo, the map of the 21 aimags and the capital, the largest
  projects, the three newest articles and how to use the site. The map
  (`src/components/province-map.tsx`) has a panel for the aimag under the
  pointer, in focus or chosen from the list:
  one with data shows its project count, total budgeted cost per budget level
  and its districts with data, and links to its overview; one without says
  so. The outlines are Natural Earth's, simplified
  (`src/lib/geo/README.md`): good for choosing an aimag, not a boundary.

  "Миний ойролцоо юу баригдаж байна вэ?" (`src/components/near-me.tsx`)
  opens the reader's khoroo on its district's khoroo map, with that khoroo's
  projects and money. Two ways in: the device's location, or choosing the
  district and the khoroo. The location is asked for only when the button is
  clicked, and the outlines and the point-in-polygon test
  (`src/lib/khoroo-locate.ts`) are loaded then and run in the browser, so the
  coordinates never leave the device and nothing is stored. The outlines are
  unofficial, so the khoroo is approximate near a boundary and the page it
  opens says so. A free-text address is not offered: Ulaanbaatar addresses
  geocode poorly, and it would send the address to a third party.
- `/aimag/ulaanbaatar` — the capital's overview, one level under the home:
  the nine districts on a map or as cards (those with data link to their
  overview, with project count and total budgeted cost), the largest
  projects, the four steps of the money trail and the newest articles. The
  footer and the scope switcher link here.
- `/duureg/<slug>` — one district's overview: totals (projects, effective
  total-cost budget per budget level, the recorded contract total, projects
  with a fired "Анхаарал шаардсан" signal), how many projects have data at each of the four steps,
  the fired signals counted per rule, a preview of the khoroo map, and the
  largest projects and suppliers.
- `/tusul`, `/duureg/<slug>/tusul` — the project index. A band at the top
  counts the scope's projects and how many of them have a tender and a
  contract found, each with its share and a link that narrows the list to
  the ones still missing that step. Below it a toolbar keeps the three
  controls a reader reaches for first — a search over name, number and
  khoroo, the administrative unit (district city-wide, khoroo or soum inside
  a unit) and the sort order (budgeted cost either way, risk index, contract
  total, project number) — and a "Шүүлтүүр" button opens the rest in a sheet
  (`src/components/project-filter-drawer.tsx`): risk band (its four, plus
  "Тооцох боломжгүй" for the projects the coverage floor holds a number back
  from), fired signal, kind of work, step with a document, and search status. Every filter
  narrows and within one filter the choices widen, except the steps, where
  checking two asks for a project that has a document at both
  (`src/lib/project-filters.ts`, tests in `tests/project-filters.test.ts`);
  chips above the list show what is on.

  A row carries the money trail with its four steps named, the recorded
  contract total and the latest financing percent, the risk index with its
  band, and the budgeted cost. The three facts beside the project are read
  apart from it (`getProjectRowFacts`, `src/lib/data/project-rows.ts`), so
  the pages that show a project without them read none of it, and the index
  is computed from the project's own signals by the same function the
  project page's card uses — a number in the list and the number on the
  project can never disagree, and below the coverage floor neither shows one.

  Filtering, sorting and paging all happen in the browser, so the page reads
  nothing request-specific and every project of the scope is in the
  server-rendered HTML; the rows after the first page carry `hidden`, and
  without JavaScript a `noscript` rule puts every row back. Four query
  parameters preselect a control: `?alkham=<budget|tender|contract|funding>`
  the step filter (the district overview's step cards link this way),
  `?dokhio=<rule id>` the fired-signal filter (the overview's "Илэрсэн дохио"
  rows, `src/lib/data/signal-summary.ts`), `?angilal=<category key>` the kind
  of work and `?erembe=<sort value>` the sort order.

  Budgets are not summed on this page, because projects can be budgeted at
  different levels. Until the sheet has khoroo codes, the khoroo filter uses
  the numbers read from project names, as the map does. The kind of work is
  read from the name too (`src/lib/project-category.ts`): seven categories,
  the first matching rule wins, and a name none of them matches is "Бусад",
  so the counts add up to the number of projects. Like the khoroo, it is a
  way to browse the list only — no signal, index or total uses it, and the
  pages say it was read from names.
- `/tusul/<project_id in lower case>` — one project: budget, tender,
  contract and financing ("Санхүүжилтийн гүйцэтгэл") with every source,
  then its signals. From 1024px a summary card with jump links stays beside
  the content; below that the same links are a bar pinned to the top
  (`src/components/project-nav.tsx`). Signals that did not fire are folded
  under one line per category and stay in the HTML.

- `/niiluulegch`, `/duureg/<slug>/niiluulegch` — every supplier named in a
  contract or a bid, in one table with a search over name and register
  number and three filters (with a contract, named only in bids, with a
  fired signal), and a second view of the same companies as the bidding
  network (`src/components/supplier-browser.tsx`). A supplier with a fired
  signal is tinted, carries the «Анхаарах» mark and leads the list; those
  with a contract are ranked by contract total, each with its share of the
  scope's recorded total. The list opens on its first rows and one button
  shows the rest; every row is in the HTML whichever view is open. Inside a
  district the amounts and shares are the district's; the signal is always
  the city-wide one, as on the supplier's own page.
- `/niiluulegch/<slug>` — one supplier. Its signals lead the page, as a
  panel that takes the colour of what fired, with the three counts and the
  figures each rule compared (`src/components/supplier-signals.tsx`);
  nothing is folded there, because a supplier has few signals and the reader
  should see what was checked even when nothing fired. Then its contracts,
  the tenders it bid in, its corner of the bidding network and the sources,
  with a row of jump links to each (`src/components/section-nav.tsx`).
  Supplier names on a project page link here.

  A supplier is the rows sharing a register number (`rd-<register>`), or,
  where no row gives one, the rows spelling the name the same way, case and
  spacing aside (`n-<hash>`; the page says the match is by name only). Names
  that differ only by legal form ("… ХХК") are listed as look-alikes and
  never merged.

  A register number is only as good as where it comes from. When the bid or
  contract document itself gives it, it is shown as is. When no document
  gives it and it was looked up in the state registry by the company's name
  (`register_source_document_id` names the registry record), the supplier
  page, the supplier list, the bid table, the contract facts and the
  repeat-winner card all say "нэрээр тулгасан" and the registry record is in
  the source list. Spellings that share such a register become one supplier,
  and its address changes from `n-<hash>` to `rd-<register>`.

  repeat-winner (`src/lib/signals/supplier-rules.ts`, thresholds in
  `config.ts`) fires when the supplier holds contracts on at least 2 projects
  and they are at least 10% of the amount of all recorded contracts. It is
  not computed while fewer than 10 contracts are recorded, or when look-alike
  names would turn a "not fired" into "fired". The share is of the contracts
  recorded here, not of every contract the district signed, and the card says
  so. It is computed when the page renders, not stored as a `Signal` row, so
  the home page's signal totals and filters do not include it.

Four more project signals were added after the spec's four (all ATTENTION,
`src/lib/signals/rules.ts`, rules 5-8; stored like the others, so they need a
re-import to appear):

| Rule | Fires when | Not computable when |
| ---- | ---------- | ------------------- |
| `short-bidding-window` | fewer working days between a tender's `publishedAt` and `openedAt` than the minimum for its procurement method (15, 21 or 5 working days; see `config.ts`) | a date is missing, the opening is dated before the publication, or the method is missing or has no minimum |
| `contract-above-tender-budget` | a contract's amount is greater than the budget of the tender it names | no tender link, no tender budget, or several contracts on one tender |
| `contract-before-tender-opening` | a contract's `signedAt` is before its tender's `openedAt` | no link, a missing date, or several contracts on one tender |
| `winner-not-lowest-bid` | the bid list is `COMPLETE`, one bid is the winner and a `VALID` bid is priced below it | the list is not `COMPLETE`, no or several winners, or a `VALID` bid has no price |

## The risk index

The team's workbook ("Tenderly – Авлигын эрсдэлийн индекс (CRI)", sheet
`Үндсэн индекс (14)`) defines a **core index of 14 indicators**, Ү1 to Ү14,
and a flat formula that turns them into one number from 0 to 100.
`src/lib/signals/core.ts` holds the 14 with their weights, conditions and
the rules that score each; `src/lib/signals/score.ts` is the formula.

| | |
| --- | --- |
| Indicator score | 0, 0.5 or 1. Blank where no rule could decide it; a blank is left out of the maths, never counted as 0 |
| Not applicable (Х) | the indicator's step does not exist for the project: one bid leaves no prices to compare, a contract looked for and not found leaves nothing after it. Neither a score nor missing data |
| Indicator weight | 2 medium, 3 strong; 34 in all |
| Index | `100 × Σ(weight × score) ÷ Σ(weight of the scored indicators)` |
| Coverage | `Σ(weight of the scored) ÷ Σ(weight of all that are not Х)` |
| Critical override | Ү11 (blacklisted winner) or Ү12 (impossible date order) scoring 1 lifts the level to at least "Өндөр" |
| Levels | 0-19.9 Бага · 20-39.9 Дунд · 40-59.9 Өндөр · 60-100 Маш өндөр |

The workbook's earlier design, 55 indicators in seven weighted categories,
is no longer what the number counts. All 55 are still in
`src/lib/signals/catalogue.ts` and on `/ersdel` as the detailed catalogue,
their rules still run, and their signals still show on a project's page.
Each core indicator names the codes of that list it replaced.

**13 of the 14 have a rule.** Ү2 (tender splitting) needs the open-tender
threshold amounts with their dates. Of the 13, four have no data in the live
sheet yet and read as blank: Ү9 (founding date), Ү10 (tender category), Ү11
(the `Blacklist` tab) and the handover half of Ү14 (`handover_search_status`).

Where the site departs from the workbook, on purpose. Each of these came out
of checking the workbook against the live sheet (122 tenders, 60 bids, 66
contracts, 2026-11-28), and `/ersdel` states each beside its indicator:

- **Ү5 counts the bids that arrived, not the valid ones.** Every recorded
  tender has exactly one valid bid, because each losing bid is recorded as
  eliminated; "one valid bid" would score 1 on all of them.
- **Ү1 and Ү14 fire only on `SEARCHED_NOT_FOUND`.** A contract or a handover
  act nobody looked for is not a broken trail. The workbook's own example
  (BZD-2026-069) scored Ү1 on a contract search still `NOT_SEARCHED`.
- **Ү6 stops at 100%.** Above it the contract exceeds the budget, which is
  Ү13; one fact does not score twice.
- **Ү4 has no 0.5 band.** The workbook's "minimum + 1 working day" is not
  stated in days; read as 15 it would score 71 of 94 open tenders for using
  the usual period. Its minimums are the workbook's 14 / 20 / 5 working
  days, where the earlier workbook said 15: the question is with its author.
- **Ү12 keeps the law's exception** (30.2) for a single bidder and a direct
  contract on the six-working-day standstill.
- **A critical indicator lifts the level below the coverage floor too.** The
  workbook's sheet shows only "coverage too low" there.
- **A number needs three scored indicators** (`MIN_INDEX_INDICATORS`), a
  floor the workbook does not have. Х leaves the coverage denominator, so a
  project whose tender was looked for and not found would otherwise show
  "100, Маш өндөр" on Ү1 alone.

Two things to know before reading an index:

- **Coverage** is by weight and is always shown beside the number. Below
  `MIN_INDEX_COVERAGE` (50%) the number is not shown at all: resting on two
  or three indicators it would read as a finding rather than a measurement.
  The indicators and the signals are still listed. On today's data only a
  project with a bid list reaches the floor, about 36 of 119.
- **Changing the formula changed the fingerprint** of the stored index, so
  the first import after this change records no "level changed" entries on
  `/shinechlel`: levels from two formulas are never compared.

Not built from the workbook yet: the separate transparency score of its
sheets `G. Индикатор (9)` and `G. 119 төсөл`, and the budget implementation
index of `Төсвийн хэрэгжилт (ТХИ)`.

### Sheet tabs for the index

Two optional tabs were added on 2026-11-27 (`OPTIONAL_TABLES` in
`src/lib/import/tables.ts`): a directory without the file, and a sheet
without the tab, both read as a tab with no rows, so nothing breaks before
the team creates them. `pnpm run sync` skips a tab the sheet does not have
and says so.

| Tab | Holds | Unlocks |
| --- | ----- | ------- |
| `Complaints` | one row per complaint about a tender: when it was filed, when it was decided, and how | A4.2 contract signed while a complaint was open (**critical**), G1.8 complaints lodged |
| `Blacklist` | the published procurement blacklist: register, name, the period barred | D1.1 the winner was barred when it signed (**critical**) |

Two guards sit in the rules rather than the data:

- A contract is matched against the blacklist **on the register number
  only**. A supplier known by name alone is never matched: a wrong match
  would say a real company was barred, and no name comparison is good enough
  to claim that. Where the register itself was looked up in the registry by
  name, the card says so before the finding.
- `Tenders.complaint_search_status` (`NOT_SEARCHED`, `SEARCHED_NOT_FOUND`,
  `FOUND`) says whether anyone checked the complaints register for that
  tender. Until it says so, A4.2 and G1.8 are not computed: no complaint on
  record is not the same as no complaint. The importer refuses a tender
  marked `FOUND` with no complaint row, and one marked `SEARCHED_NOT_FOUND`
  that has them.

### Category D and personal data

Four of the workbook's D indicators — D1.3 (convictions), D2.1 (bidders
sharing a director or owner), D2.4 (the consultant who wrote the
specification) and D2.5 (a winner connected to an official) — need records
about **named individuals**. The data model holds nothing about private
individuals today, the submission form is built to keep it that way, and the
importer rejects anything that looks like a personal register number
(`src/lib/import/fields.ts`). Building them reverses that, so they are left
as `needs-data` with that reason on `/ersdel`; it is a decision for the team,
not a coding task. D1.2 (tax and social-insurance debt) and G1.1 (the
procurement plan) are about organisations but need datasets we do not have.

### Sheet columns for the index

Seven columns were added to the importer on 2026-11-27, all optional
(`OPTIONAL_COLUMNS` in `src/lib/import/schemas.ts`): a tab without them is
read as if every cell were blank, so nothing breaks before the team fills
them in. [docs/sheets.md](docs/sheets.md) is the contract;
`data/template/README.md` records which of them the live Google Sheet has:
all nineteen were added on 2026-11-27, at the right end of each tab, and
are still empty.

| Tab | Column | Unlocks |
| --- | ------ | ------- |
| `Tenders` | `awarded_at` | A3.3 evaluation longer than 30 working days, A3.4 evaluation of one or two days |
| `Tenders` | `award_notice_published_at` | A4.1 contract signed inside the standstill, G1.5 notice published late |
| `Tenders` | `category` | D3.3 one supplier's share of a category, D3.4 repeat awards in a category |
| `Progress` | `paid_amount`, `paid_amount_unit`, `year_budget_amount`, `year_budget_amount_unit` | E1.3 financing above the contract |

The importer refuses `awarded_at` before `opened_at`, and
`award_notice_published_at` before `awarded_at`. `paid_amount` without
`year_budget_amount` is refused too: a figure with no denominator cannot be
checked against the row's percent.

Eight more followed the same day, for the indicators about changes to a
tender or a contract and about the company's age:

| Tab | Column | Unlocks |
| --- | ------ | ------- |
| `Tenders` | `deadline_extension_count` | A2.4 bid deadline extended two or more times; also needed by A2.2 |
| `Tenders` | `documents_amended_at` | A2.2 documents changed within five working days of the opening, deadline not moved |
| `Tenders` | `evaluation_extended` | A3.2 evaluation over 15 working days with no extension |
| `Tenders` | `award_notice_search_status` | G1.4 award notice looked for and not found |
| `Tenders` | `retender_of` | C1.5 cancelled and re-announced although a qualifying bid had come |
| `Contracts` | `extension_count` | F1.2 contract extended two or more times |
| `Contracts` | `supplier_changed` | F1.1 contract passed to another company |
| `Contracts` | `supplier_founded_at` | D3.1 supplier founded less than three years before signing |
| `Contracts` | `handover_search_status` | Ү14 contract ended, handover act looked for and not found |

Three things these rules will not do:

- **Read a blank as "no".** `0` extensions and `FALSE` are findings somebody
  made; a blank cell is NOT_COMPUTABLE. The two TRUE/FALSE columns are
  dropdowns that may be blank, never checkboxes.
- **Treat a blank notice date as an unpublished notice.** Only
  `award_notice_search_status = SEARCHED_NOT_FOUND` fires G1.4, and not
  while the notice is still inside the five working days the law gives.
- **Guess the order of events.** A2.2 is decided only where the deadline is
  known never to have moved; with an extension on record we cannot tell
  whether it came before or after the change to the documents.

Two limits worth knowing. C1.5 can only fire or stay uncomputed: a tender
with no `retender_of` is not known to be a first announcement, so it never
scores 0 on that indicator. And D3.1 is about the company's age only — a
founding date is recorded for a supplier identified by its register number,
and nothing about its founders or directors is stored (see "Category D and
personal data").

Three more on `Tenders` (2026-11-28):

| Column | Unlocks |
| ------ | ------- |
| `bid_deadline_at` (`YYYY-MM-DD HH:MM`), `opened_time` (`HH:MM`) | A3.1 bids opened more than an hour after the deadline |
| `cancellation_reason_search_status` | C1.2 tender ended with no award and the published reason was looked for and not found |

Both times are the wall clock in Ulaanbaatar and are stored without a time
zone, the way the date-only columns are: they are only ever set against each
other. A3.1 needs the minute on both sides; with a deadline but no opening
time it fires only when the opening is on a later date. C1.2 follows the
same rule as G1.4 — the tender's `CANCELLED` status alone never fires it,
only `SEARCHED_NOT_FOUND` does. The sheet has one status for a tender that
ended without an award, so "all bids rejected" and "cancelled" are not told
apart; the law asks for a published reason in both cases.

`src/lib/funding.ts` now prefers the two Progress amount columns and falls
back to reading the Shilen Dans sentence out of `note` only while they are
blank, so the dependency on that exact wording (open question 8) ends as
soon as the sheet is filled in.

The 7-day threshold is a default that has not been agreed with the PM or
checked against the procurement law.

Every **fired** signal card has an "Энэ талаар лавлах" disclosure: a
request-for-information letter built from the signal's wording, inputs and
sources (`src/lib/signals/inquiry.ts`), with a copy button. Nothing is sent;
the reader fills in the addressee and their own name and sends it themselves.

- `/argachlal` — methodology: every signal's firing condition with its
  thresholds (read from `config.ts`), when it cannot be computed, and the
  closest indicator in Cardinal, the Open Contracting Partnership's red-flag
  library (`src/lib/signals/methodology.ts`). Four rules map to a Cardinal
  indicator (R003, R018 twice, R036); the rest have none and say why.
- `/ersdel` — the risk index: the formula, the three scores and the "not
  applicable" mark, the bands, the critical override and the two floors,
  the 14 core indicators by stage with where each departs from the
  workbook, then the workbook's full list of 55 grouped by category. Each
  row carries its conditions and either the rules behind it or what it
  would take. Every number is read from `config.ts`, `core.ts` and
  `catalogue.ts`, so the page cannot drift from the rules
  the import runs. A project page carries the same index as a card above its
  signals (`src/components/risk-index-card.tsx`), computed when the page
  renders from the signals shown below it.

The header's "Өгөгдлийн тухай" item opens `/argachlal`; `/argachlal`,
`/ersdel`, `/burdel`, `/dutuu`, `/shinechlel` and `/medeelel` share a row of
tabs at the top (`src/components/data-tabs.tsx`).

- `/medeelel` — citizen reports ("Иргэдийн мэдээлэл"): every project with
  reviewed reports, the most reported first, with its count per issue (see
  "Citizen reports"). One page for the whole site.

- `/burdel` — data coverage: how many projects have each step of the money
  trail, how many tenders, contracts and bids have the fields the signals
  need, and per rule how many projects fired, did not fire or could not be
  computed (`src/lib/data/coverage.ts`). REJECTED rows are not counted. It
  also draws the **evidence network** (`src/lib/data/evidence-network.ts`):
  the source documents and the projects whose facts cite them, which answers
  which documents much of the data leans on and which projects lean on one
  document only.

  Three graphs are drawn from the same pure-builder-plus-component pattern,
  each on its own page and none of them feeding a signal or a total:

  | Graph | Built by | Drawn on |
  | ----- | -------- | -------- |
  | Bidding network — companies and the projects or tenders they bid on or hold a contract for, with the district offices' invitation lists (`data/organizer/`) as a second layer that only adds what the curated rows lack | `src/lib/data/bid-network.ts`, `network.ts` | the supplier list's second view, a supplier's own page (its corner of it), the khoroo map (who builds where) |
  | Evidence network — documents and the projects citing them | `src/lib/data/evidence-network.ts` | `/burdel` |
  | Signal clusters — projects and the rules that fired on them, so projects with the same pattern sit side by side; a rule that fires on most projects is marked a hub so it does not turn the graph into a star | `src/lib/data/signal-clusters.ts` | `/ersdel` |

- `/dutuu`, `/duureg/<slug>/dutuu` — the gap queue ("Дутуу баримт"): one row
  per project with what its money trail is still missing, largest total cost
  first (`src/lib/data/gaps.ts`). A row lists the steps with no data (tender,
  contract, financing, each with its search status), the tenders whose bid
  list is not marked `COMPLETE`, the contracts with no handover date, and a
  count of its `UNVERIFIED` rows. A filter narrows the list to one kind of
  gap. A gap is data the site does not have, never a finding, and the page
  says so. With the form configured (see "Submissions") every gap carries a
  "Баримт илгээх" link, and so does a step without data on a project page.
- `/shinechlel`, `/duureg/<slug>/shinechlel` — what's new ("Шинэчлэл"): what
  each import changed compared with the data it replaced, newest import
  first, grouped by project. The date in the notice bar links to it. An
  entry is a new project, a removed project, a new budget line, tender,
  contract or financing report on a project that was already there, a
  handover date recorded on an existing contract, a signal that started
  or stopped firing, or a risk level that moved
  (`src/lib/import/changes.ts`). A new project is one
  entry; its rows are not listed again. Corrections to an existing row (an
  amount, a supplier name's case or spacing) are not entries, `REJECTED`
  rows never appear, and a signal is compared only with the same version of
  its rule, so adding or rewriting a rule does not fill the list. A risk
  level is compared the same way: only with a level the same rules, weights
  and bands produced, and an import from before the index was stored has
  nothing to compare with. A signal
  can fire with no change in the sheet, because a date passed. The page
  shows the last 20 imports that changed something.

- `/khailt.json` — the index behind the header search (`src/lib/search.ts`):
  every project (name, number), supplier (every spelling, register number)
  and tender code. Fetched once when the search opens; matching happens in
  the browser. REJECTED rows are left out.
- The notice bar above the header carries the date and time of the data, the
  newest articles' titles and the scope switcher
  (`src/components/district-switcher.tsx`): the country (on the national
  home only), the city or one district. It keeps the list page when
  switching; from the home every choice opens that scope's overview. A
  district with no projects is named but is not a link.

- `/tusul/<slug>/data.json` — the project page's data as a JSON download
  (`src/lib/data/export.ts`): budget lines, tenders with bids, contracts,
  financing reports, signals with their wording and raw inputs, and the
  source documents. No REJECTED row is in it. Amounts are whole tögrög as
  strings; dates are `YYYY-MM-DD`. The project page links to it.

- `/gazriin-zurag` — the nine districts laid out roughly by position (a
  schematic, not a map), each with data linking to its khoroo map.
- `/duureg/<slug>/gazriin-zurag` — khoroo map: the district's khoroos shaded by the number
  of projects naming them, with each khoroo's projects listed below. A
  switch shows the same khoroos as outlines or as a grid of numbered tiles
  (`src/components/khoroo-explorer.tsx`); clicking one lists its projects
  beside it. A district without outlines in `src/lib/geo` gets the grid only. No
  project has a khoroo code or coordinates yet, so the khoroo is read from
  the project's name (`khoroosFromName` in `src/lib/khoroo.ts`); projects
  whose name has no khoroo are listed separately, and a project naming
  several khoroos counts in each. The outlines are unofficial
  (`src/lib/geo/README.md`). The map is a display aid only: no signal or
  total uses it.

  Beside each khoroo's projects is its money: the total cost of the projects
  naming it, one line per budget level, never added across levels
  (`src/components/khoroo-money.tsx`). A project naming several khoroos is
  counted in each one's total in full rather than split between them, so the
  khoroo totals must not be added together either; the page says so.
  `?khoroo=<number>` opens the page on one khoroo, and `&bairshil=1` says it
  was found from the reader's location, which is what the home page's
  "Миний хороо" links to.

- `/posts` and `/posts/<slug>` — articles: overviews and explanations
  written from the site's data. The three newest also appear on the national
  home and on the capital's overview. See "Articles" below.

## Articles

Articles are the one part of the site that does not come from the import.
They are written in a Sanity Studio (`studio/`, a second pnpm workspace
package) and read by the web app from the project's public dataset
(`src/lib/articles.ts`; no token). The web app never serves the Studio.

```bash
pnpm --filter tenderly-studio dev      # the Studio at http://localhost:3333
pnpm --filter tenderly-studio deploy   # publish it to Sanity's hosting
```

- The web app needs `SANITY_PROJECT_ID` (and `SANITY_DATASET`, default
  `production`) at run time. Unset, the section is empty and the home page
  leaves it out; `pnpm build` needs neither.
- The schema is `studio/schemaTypes/documents/article.ts`: title, slug,
  excerpt, optional cover image, publication date, optional author and
  district, the data date its numbers were taken at, and a Portable Text body
  that may hold images with captions. Every image needs alt text.
- Images come from Sanity's image CDN at a few widths
  (`src/components/article-image.tsx`). The cover is cut to 16:9 around the
  focus point the author sets in the Studio; images in the body keep their
  shape.
- **Sample articles.** An article with `isFixture` on was written by AI. The
  page says so in a box under the title, the list tags it, and it is served
  with `noindex`. The three there now were written from the data of
  2026-11-26: every number in them was computed from the database, and they
  describe totals and coverage only, never a fired signal or one supplier.
  They do not update when the data does. To remove them, delete the documents
  matching `*[_type == "article" && isFixture == true]` in the Studio.
- Articles are fetched on every request (`cache: "no-store"`), like every
  other page; Sanity's CDN serves the query.

## Assistant

A button in the corner of every page ("Өгөгдлөөс асуух") opens a panel where
a reader asks about the data in plain Mongolian, for example "which projects
over a billion ₮ have no contract recorded?". It is the site's one AI feature
(SPEC.md, "Assistant").

- **How it stays current.** The model has no copy of the data. For each
  question it calls read-only lookups (`src/lib/chat/tools.ts`) that run the
  same queries as the pages, so a new import is in the very next answer.
  Counts and totals are computed in code (`src/lib/chat/answers.ts`), and
  the links under an answer come from the lookups, not from the model.
- **Turning it on.** Set `ANTHROPIC_API_KEY` at run time. Unset, the button
  is not rendered and `POST /asuult` answers 404; `pnpm build` and
  `pnpm test` need no key. `CHAT_MODEL` picks the model (default
  `claude-haiku-5-5`).
- **Cost.** Anyone can open the panel, so use a key from its own workspace
  in the Anthropic Console and set a monthly spend limit on that workspace.
  When the limit is reached the panel says it is unavailable and the rest of
  the site is unaffected. Each question is also bounded in code: 500
  characters, 12 earlier messages, 6 requests to the model, 20 rows per
  lookup. The server log has one line of token counts per question.
- **What leaves the site.** The reader's question, the conversation so far
  and the public records the lookups read are sent to Anthropic's API.
  Nothing is stored by the app: the conversation lives in the browser tab
  and is gone on reload.
- **Changing its behaviour.** The instructions are `src/lib/chat/prompt.ts`;
  the panel's wording is `CHAT` in `src/lib/labels.ts` (still to be reviewed,
  like the other labels). `tests/chat.test.ts` covers the lookups, the
  request validation and the prompt; no test calls the API.

## Submissions

The gap queue can ask readers for the documents it is missing. For
documents the site stores nothing (a reader's report about a project is
separate; see "Citizen reports"): a "Баримт илгээх" link opens the team's Google Form
in a new tab, already filled in with the project's ID and the missing item
(`src/lib/submit.ts`). The reader pastes a link to the document and sends the
form themselves.

- **Turning it on.** Set `SUBMIT_FORM_URL` to the form's public address, and
  `SUBMIT_FORM_ENTRY_PROJECT` and `SUBMIT_FORM_ENTRY_ITEM` to the numbers
  after `entry.` in the form's "Get pre-filled link" for the project-ID and
  missing-item questions (see `.env.example`). Unset, the queue is shown
  without links; `pnpm build` and `pnpm test` need none of them. Only an
  `https` address is accepted.
- **The form.** Four questions are enough: project ID, missing item, a link
  to the document (required), and where it was found. Do not ask for a name
  or collect email addresses: the data model holds nothing about private
  individuals, and neither should the form.
- **Where answers go.** The form's responses are linked to a spreadsheet of
  their own (Responses → Link to Sheets → Create a new spreadsheet), kept
  apart from the data sheet so that nothing unreviewed sits beside the data.
  `pnpm run sync` never reads it.
- **Review.** Nothing a reader sends is shown until someone on the team has
  opened the document, added it to `Sources` and entered the fact in the
  right tab, as `UNVERIFIED` until it is checked. The steps are in
  [docs/sheets.md](docs/sheets.md).
- **What leaves the site.** Nothing. The link carries a public project ID
  and a label; what the reader types goes from their browser to Google.

## Citizen reports

A reader can report a problem with a project from the "Иргэний санал,
гомдол" section of its page: they pick an issue, optionally add a few
words, and send. No account, name or contact is asked for. The issues are
offered in an order that fits the project (its stage and its fired
signals), and picking one fills in a sentence the reader can change
(`src/lib/reports/issues.ts`).

- **What is stored.** The project, the issue, the reader's text if they
  wrote any, and the time, in the `CitizenReport` table. Not the reader's
  address: only a keyed hash of it with the date, to cap one sender at five
  reports a day. Set `REPORT_HASH_KEY` to give that hash its own key;
  unset, `DATABASE_URL` is the key.
- **What is shown.** Nothing until the team has reviewed a report. Then the
  project page shows, per issue, how many reviewed reports there are. A
  report's text is never shown.
- **Imports leave reports alone.** The table has no link to `Project`, so
  `pnpm run import` and the sheet sync neither read nor clear it.
- **Review.**

  ```bash
  pnpm run reports                # the reports waiting for review
  pnpm run reports all            # every report, with its status
  pnpm run reports accept 3 5 8   # count these on their project pages
  pnpm run reports reject 4       # keep these off the pages
  ```

  It works on the database in `DATABASE_URL` and prints which one that is.
  For production, run it with the production address:
  `DATABASE_URL="…" pnpm run reports`. Accept a report when it is about
  the project and is something a person could have seen; reject spam,
  abuse, and anything that names a private individual.

## Importing data

```bash
pnpm run import data/sample --as-of=2026-11-14
```

Use `pnpm run import`, **not** `pnpm import`: `pnpm import` is a built-in
pnpm command (it converts lockfiles) and never reaches our script.

What the import does (`scripts/import.ts`, code in `src/lib/import/`):

1. Reads one CSV per sheet tab from the directory: `admin_units`,
   `source_documents`, `projects`, `budget_lines`, `tenders`, `bids`,
   `contracts`, `progress_reports`. All eight must exist. Each is the tab as
   downloaded from Google Sheets: rows 1–4 and 6 are ignored, row 5 is the
   header, and rows whose own ID starts with "ЖИШЭЭ" (the sheet's examples,
   row 7 on) are skipped. Real data starts on row 8.
2. Validates every file with zod, plus cross-row rules (unique IDs,
   references, winner bids must be `VALID`, bid counts, search statuses that
   contradict the rows, …). On any error it prints `file row N, column:
   reason` for every problem, where N is the **sheet** row number, exits
   non-zero and does not touch the database.
3. Replaces all tables in one transaction. If anything fails, the previous
   dataset stays exactly as it was. Running it twice with the same files
   gives the same result.
4. Records an `ImportRun` (only the latest is kept). `--as-of` sets "today"
   for this import and its signals; the default is today's date in
   Ulaanbaatar.
5. Computes the signals (`src/lib/signals/`) for every project with the same
   `asOfDate` and writes them in the same transaction, then prints how many
   fired, did not fire, could not be computed, and rest on UNVERIFIED rows.
   Each project's risk index is stored beside them (`ProjectRiskIndex`) with
   a fingerprint of the rules, weights and bands that produced it.
6. Compares the data and signals with what was there before and adds the
   differences to `ImportChange` in the same transaction (the `/shinechlel`
   page). This is the one table an import never clears. The first import
   into an empty database records nothing, and an import that changes
   nothing adds nothing. The last line of the output says how many entries
   were added.

Exit codes: `0` imported, `1` invalid data or database error (nothing
changed), `2` bad command line, `3` refused for safety.

### Syncing straight from the Google Sheet

```bash
pnpm run sync            # pull, validate, write the result to the sheet, import
pnpm run sync --check    # the same, without importing
```

`pnpm run sync` (`scripts/sync.ts`, code in `src/lib/sync/`) replaces the
manual "download each tab as CSV" step, so the people filling in the sheet
never touch files or the repository:

1. Reads the eight data tabs through the Google Sheets API, as displayed, and
   writes them to `data/sheets/` (or `--out=<dir>`) exactly as a CSV download
   would, so row numbers still match the sheet.
2. Validates them with the importer above.
3. Rewrites the sheet's `Импортын алдаа` tab (created on the first run): a
   status line with the time in Ulaanbaatar and, if anything is wrong, one row
   per problem with the tab, row, column, a link to the cell, and the reason.
4. If there were no problems and `--check` was not given, runs the import.
   `--as-of`, `--allow-production` and `--allow-empty` are passed on.

Setup, once: create a Google Cloud service account with the Sheets API
enabled, share the sheet with its email as **Editor**, and set
`GOOGLE_SHEET_ID` and `GOOGLE_SERVICE_ACCOUNT_JSON` (see `.env.example`).
`.github/workflows/sync.yml` runs the same command from the repository's
Actions tab ("Sync data from Google Sheet" → Run workflow, mode `check` or
`publish`; target `production` or `staging`, see "Staging"); it needs those
two values and `DATABASE_URL` as repository secrets, plus
`STAGING_DATABASE_URL` for the staging target. Exit codes are the import's, plus `4`: the sheet could not be read.
`tests/sync.test.ts` covers it against a stand-in for Google; no test calls
the real API.

An import with no projects (for example the untouched template, where every
row is an example) is refused, because it would empty the site; pass
`--allow-empty` if that is really intended.

Safety: when `NODE_ENV=production`, the import refuses to run without
`--allow-production`, always refuses a directory named `sample`, and refuses
any data whose names carry the sample marker "ЖИШЭЭ".

The PM–developer contract for the Google Sheet export is
[docs/sheets.md](docs/sheets.md) (in Mongolian). Column names come from the
sheet itself, exported to [data/template/](data/template/); its README lists
the changes the Google Sheet still needs.

## Data

- `data/template/` — each sheet tab as downloaded, with only the ЖИШЭЭ
  example rows; the source of truth for column names.
- `data/sample/` — three **fictional** projects for development, laid out
  like a real download (the template's rows 1–7, then sample rows from row 8).
  IDs start with `SAMPLE-` (so they are not skipped as examples), every name
  starts with "ЖИШЭЭ", every URL is on the reserved `example.org` domain, and
  company register numbers are `000000X`, so none of it can be mistaken for a
  real organisation. Designed to exercise different states:

  | Project (URL slug) | Exercises |
  | ------------------ | --------- |
  | `sample-p001` ЖИШЭЭ Цэцэрлэгийн барилгын өргөтгөл | Complete chain: approved + amended budget, verified tender with a complete bid list (one valid bid at 99.3% of the tender budget), contract, progress, handover with its own act |
  | `sample-p002` ЖИШЭЭ Гудамжны гэрэлтүүлэг | Missing tender: the only candidate is `REJECTED` and tender/contract searches are `SEARCHED_NOT_FOUND`; conflicting amendments on the same date (budget unresolved); lines at two budget levels and both scopes |
  | `sample-p003` ЖИШЭЭ Спорт талбайн засвар | Unverified manual tender link; incomplete bid list (2 of 4 bids, one with unknown evaluation); contract extended by an amendment, past its new end date, not handed over; a `REJECTED` budget line and a `REJECTED` progress report kept for internal checking |

- `data/sheets/` — real data: the eight tabs downloaded from the team's
  Google Sheet, renamed to the importer's file names. Values there are never
  invented or edited by hand outside the sheet. Every progress row in it is
  financial execution (Shilen Dans), not physical progress.

### Sources

- **Admin unit codes**: TODO — confirm which official territorial code list
  is used (see open questions below).
- Budget, tender, contract and progress facts: each row cites a
  `SourceDocument` (URL, publisher, retrieval date).

## Data model notes

See `prisma/schema.prisma`; the sheet side is [docs/sheets.md](docs/sheets.md).

- **The PM's stable text IDs** (`project_id` like `BZD-2026-001`, `tender_id`,
  `source_document_id`, `admin_unit_code`) are the keys of the tables other
  tabs refer to; other tables have generated IDs. A project's URL slug is its
  `project_id` in lower case (`bzd-2026-001`), so renaming a project never
  changes its URL.
- **Amounts**: the sheet has `amount` / `budget_amount` / `price` /
  `contract_amount` plus a unit column. The database keeps the normalized
  whole-MNT value (`*Mnt`), the unit and the cell text (`*Text`); budget lines
  also keep the document's own wording (`originalAmountText`). Conversion uses
  exact integer arithmetic; up to 2 decimals of tugrik are rounded half-up.
- **Every contract fact has its own evidence**: the contract
  (`sourceDocumentId`), the extension (`amendmentSourceDocumentId`) and the
  handover (`handoverSourceDocumentId`), each with a page.
- **Verification**: tenders, budget lines, contracts and progress reports have
  `verificationStatus`. `REJECTED` rows are stored only for internal checking
  and are excluded from every total, timeline and signal; `UNVERIFIED` rows
  are shown, clearly marked "Баталгаажаагүй". A blank status in the sheet
  means `UNVERIFIED` (except tenders, where it is required).
- **Missing vs. verified negative**: a blank cell always means "not known".
  Checked findings have explicit values: per-project
  `tender/contract/progressSearchStatus` (`NOT_SEARCHED`,
  `SEARCHED_NOT_FOUND`, `FOUND` — a data-quality note, never evidence of
  wrongdoing), `bidListStatus` `COMPLETE` vs `PARTIAL`/`UNKNOWN`,
  `evaluationStatus` `UNKNOWN`, and `reportedBidderCount` (blank = unknown,
  `0` = a document says no bids).
- **Every project name has a source**: the project's own `source_document_id`
  or a budget line that is not `REJECTED`.
- **Gaps the import accepts as "not known"**: a blank `admin_unit_code` (the
  official khoroo codes are not entered yet) and a blank `supplier_register`
  (tender.gov.mn result tables and OpenDataLab give company names only). With
  a blank register, duplicate bids are detected by company name.
- **A register taken from the state registry**: Bids and Contracts have an
  optional `register_source_document_id`. Blank means the row's own document
  gives `supplier_register` (or there is none). Filled in, it names the
  Sources row of the registry record the number was taken from, after a
  search by the company's exact name found exactly one legal entity. That is
  a match by name, not something a tender document states, and the site says
  so wherever the number is shown. The import rejects it without a register
  number, or when it repeats the row's own `source_document_id`. A sheet that
  does not have the column yet is read as if every cell were blank.
- **Signals** count VERIFIED and UNVERIFIED rows and ignore REJECTED ones. A
  FIRED or NOT_FIRED result that would change without its UNVERIFIED rows is
  stored with `basedOnUnverified` and those rows' source documents. No rule
  reads the progress percent as completion; rules only see whether any money
  had been paid. Signals store facts; their page wording is in
  `src/lib/signals/messages.ts`.
- Validation rules are spelled out in `tests/validate.test.ts`.

## Tests

```bash
pnpm test
```

Unit tests need no database. The database tests (load, reload, rollback,
citizen reports)
run only when `TEST_DATABASE_URL` is set; they migrate and wipe that
database, and refuse to run if it equals `DATABASE_URL`.

### End-to-end check

```bash
pnpm e2e              # or: pnpm e2e --skip-build
```

`scripts/e2e.ts` runs the whole chain on `TEST_DATABASE_URL` (wiped; same
safety rules as the tests). It builds the app with no reachable database,
then for `data/sample` and `data/sheets` in turn imports with the real CLI
(which writes the signals), starts the production server and fetches the
home page, every project page and an unknown slug. It checks the pages
against the database:

- status codes (200, and 404 for an unknown project), the as-of date in the
  footer, the project count, a link to every project, the effective total
  per budget level and the number of projects with a fired attention signal;
- the national scope: the home's map names all 22 units and counts 1 with
  data, links to `/aimag/ulaanbaatar`, and an aimag without data
  (`/aimag/dornod`) is a 404; the capital's overview names all nine
  districts and links only to those with projects, the others being 404;
- on every project page: the name, the "Санхүүжилтийн гүйцэтгэл" step,
  never "N% дууссан", and for every signal its title, status, formula lines,
  reason and the "баталгаажаагүй өгөгдөл дээр суурилсан" marker;
- that no document cited only by `REJECTED` rows and no `REJECTED` budget
  amount appears;
- the supplier list and every supplier page (grouped again from the rows):
  the supplier count, contract count and total, links to the projects and
  back from them, the repeat-winner signal, and 404 for a supplier named
  only by `REJECTED` rows;
- every project's `data.json`: headers, format, as-of date, row counts,
  contract amounts, signals, no `REJECTED` row, every cited source listed;
- the methodology page (an entry, title and formula per rule), a sample of
  the data coverage counts with the whole signal table, and the khoroo map's
  per-khoroo project counts and links;
- the gap queue at both scopes: its four counts, a link to every project
  with something missing and to no other, and the submission links, which
  must be there with the form configured (the `data/sample` run) and absent
  without it (the `data/sheets` run);
- for `data/sample`, hand-written expectations (the 99.3 % formula, the
  unresolved budget, the extension, the hidden rejected rows).

It exits 1 and lists the failed checks if anything is off. It was confirmed
to catch a regression by removing the `REJECTED` filter on progress reports
(2 checks failed).

## Rendering behaviour

Every page is rendered on the server **per request** (`dynamic =
"force-dynamic"` in `src/app/layout.tsx`); the build output lists `/` and
`/tusul/[slug]` as `ƒ (Dynamic)`. Nothing is prerendered or cached, so a new
import shows up on the next page load.

- `pnpm build` never connects to the database: the Prisma client is created
  on first use in a request (`src/lib/prisma.ts`). Verified with
  `DATABASE_URL` pointing at a closed port.
- At run time a page that cannot reach the database shows a Mongolian error
  page; an unknown project slug gives a 404.
- Static generation and ISR are **not** enabled. Most of the site is ready
  for it: data is read only in server components, nothing reads cookies, and
  a page's content depends only on the database — the project list's
  filters, its sort and its paging all run in the browser, so `/tusul` reads
  nothing request-specific however many query parameters link to it. What
  would have to be dealt with first:

  | Reads | Where | What it would take |
  | ----- | ----- | ------------------ |
  | `searchParams` | `/posts` (`?khuudas=<n>`, nine articles to a page) and `/duureg/<slug>/gazriin-zurag` (`?khoroo=`, `?bairshil=`, from the home page's "Миний хороо") | render each page of articles as its own route, and open the khoroo picker from the fragment or in the browser instead |
  | `headers` | the citizen report's server action (`src/lib/reports/action.ts`), for the rate-limit hash | nothing: a server action is not part of a page's render |
  | the environment | the root layout, to decide whether the assistant's button is rendered; `POST /asuult` is the one request-specific route | nothing, as long as the key is set at build time too |

  Beyond that, switching means replacing the `dynamic` line and adding
  `generateStaticParams` for `/tusul/[slug]`.

## Shared links

A project link pasted into Facebook, Messenger or X shows a picture with the
project's name, its total cost and how many of the four money-trail steps
have a document, plus the same facts as one line of text.

- The picture is `/tusul/<slug>/opengraph-image` (1200 × 630 PNG), drawn per
  request by `src/app/tusul/[slug]/opengraph-image.tsx` with `next/og`. It is
  served with `max-age=0`, so a new import changes it on the next fetch.
- The facts come from `src/lib/share.ts` (tests in `tests/share.test.ts`),
  which the page's description reads too. The total cost is shown only when
  the data has exactly one; otherwise the picture says so in words.
- `next/og` cannot read WOFF2, so `src/assets/fonts/` holds Manrope Medium
  and Bold as TTF (converted from `design/tenderly/reference/fonts/`).
- The picture's address must be absolute. Set `SITE_URL` to the public
  address; see "Deployment".
- Facebook keeps its own copy of a link's preview. After a change, the
  [Sharing Debugger](https://developers.facebook.com/tools/debug/) shows what
  it has and "Scrape Again" refreshes it.

## Budget selection algorithm

Implemented in `src/lib/budget/effective.ts` (tests in
`tests/budget.test.ts`). For each project, separately for every
(amount scope, budget level) pair — `TOTAL_COST` / `YEAR_ALLOCATION` ×
district / capital / state:

1. Ignore `REJECTED` lines. `VERIFIED` and `UNVERIFIED` lines both count;
   an unverified result is marked "баталгаажаагүй".
2. If there are `AMENDED` lines, take the ones with the latest `decidedAt`.
   Otherwise take the `APPROVED` lines with the latest `decidedAt`.
3. If those lines all have the same amount, that is the effective budget
   (a `VERIFIED` line is preferred as the cited evidence). If they disagree,
   the budget is unresolved and shown as "Тодорхойгүй".

Assumptions: APPROVED and AMENDED lines are never added together; an
amendment replaces the whole amount for its scope and level. Different
scopes and levels are never mixed or added: the project page shows each
pair separately, and the home page totals only the effective `TOTAL_COST`,
one total per budget level. Projects whose `TOTAL_COST` is unresolved are
left out of that total and counted beside it; projects without a
`TOTAL_COST` line are counted too.

## Deployment

What runs: one Node.js process (`next start`) and one PostgreSQL database.
No other services, no cron, no queue. Any host that keeps a Node.js ≥ 22.12
process running next to PostgreSQL works (a VPS behind a TLS proxy, or a
platform with managed PostgreSQL). On serverless hosts every instance opens
its own `pg` pool; use the provider's pooled connection string there.

Environment: `DATABASE_URL` (read at run time and by the import), optionally
`PORT` (default 3000) and `SITE_URL`, the public address
(`https://example.mn`, no trailing slash), which shared links need for their
preview picture; on Vercel without a custom domain it can stay unset. Never set `TEST_DATABASE_URL` on a production
machine: `pnpm test` and `pnpm e2e` wipe it.

### First deploy

```bash
pnpm install --frozen-lockfile        # runs prisma generate
pnpm build                            # needs no database; can run in CI
pnpm db:deploy                        # apply migrations to DATABASE_URL
NODE_ENV=production pnpm run import data/sheets --allow-production
pnpm start                            # PORT=8080 pnpm start to change the port
```

Then check that the import printed the expected per-table counts and that
the footer shows the expected "Өгөгдлийн огноо".

### Vercel

The app deploys to Vercel with the default settings. `pnpm build` runs
`prisma generate` itself (Vercel may reuse cached dependencies and skip the
install hook) and needs no database. What Vercel does not do
for you:

1. **A database Vercel can reach.** A PostgreSQL on your own computer is not
   reachable from Vercel. Use a hosted PostgreSQL (for example one from the
   Vercel Marketplace, or any provider).
2. **`DATABASE_URL` in the project's environment variables** (Project →
   Settings → Environment Variables), for Production and, if you use them,
   Preview. Prefer the provider's *pooled* connection string, since every
   serverless instance opens its own connection pool. Add `sslmode=require`
   if the provider asks for it.
   To turn the assistant on, add `ANTHROPIC_API_KEY` there too (see
   "Assistant").
3. **Redeploy** after adding or changing it: environment variables only
   apply to new deployments.
4. **Migrate and import from your machine** against the same database
   (the provider's direct, non-pooled string is safer for migrations):

   ```bash
   DATABASE_URL="<direct connection string>" pnpm db:deploy
   NODE_ENV=production DATABASE_URL="<direct connection string>" pnpm run import data/sheets --allow-production
   ```

If `DATABASE_URL` is missing or the database is unreachable, every page
shows "Өгөгдөл ачаалахад алдаа гарлаа" with an error code, and the
browser console shows "Minified React error #441" (an error in a server
component; React hides the message in production). The cause is in the
project's runtime logs (Vercel → Logs, or `vercel logs <deployment URL>`),
on the entry whose `digest` matches the error code.

### Updating the data

1. Download the eight tabs as described in [docs/sheets.md](docs/sheets.md),
   replace the files in `data/sheets/`, and commit them.
2. Run `NODE_ENV=production pnpm run import data/sheets --allow-production`.
   Every file is validated first; on any error it lists sheet rows and
   changes nothing. Otherwise data and signals are replaced in one
   transaction, and the pages show them on the next load (no rebuild or
   restart).
3. Signals are computed at import time with `--as-of` (default: today in
   Ulaanbaatar). They do not move with the clock, so re-run the import to
   refresh date-based signals (contract end dates, stale reports), for
   example the morning of the demo.

Production imports refuse a directory named `sample`, data marked "ЖИШЭЭ",
and an import with no projects (unless `--allow-empty`).

### Updating the code

`pnpm install --frozen-lockfile && pnpm build`, then `pnpm db:deploy` if
`prisma/migrations/` changed, then restart `pnpm start`. Apply migrations
before starting the new code.

On Vercel the build only runs `prisma generate`; the migrations are applied
by `.github/workflows/migrate.yml`, on every push to `main` (production) and
to `develop` (staging). Vercel does not wait for it: the new code can be live
a minute or so before its migration has finished, and data pages that need
the new schema show "Өгөгдөл ачаалахад алдаа гарлаа" until it has (a whole
day of that, with no workflow, on 2026-11-27). The migrations here only add
columns and tables, so the old code is unaffected. A migration that does more
than add needs `pnpm db:deploy` run against production by hand **before** the
release is merged. If the run fails, the Actions tab shows it; fix and re-run
it there. Follow a release with a publish run of the sync so the signals are
recomputed by the new rules.

### Staging

Two environments, one Vercel project:

| | Production | Staging |
| --- | --- | --- |
| Branch | `main` | `develop` |
| Vercel | the production deployment | the preview deployment of `develop` (a fixed address, `…-git-develop-….vercel.app`) |
| Database | `DATABASE_URL` | `STAGING_DATABASE_URL`, a separate database (a Neon branch of production) |
| Migrations | `.github/workflows/migrate.yml`, on every push to `main` | the same workflow, on every push to `develop` |
| Data | sync workflow, target `production`: the sheet | sync workflow, target `staging`: the sheet plus invented rows ("Demo data") |

Work goes feature branch → pull request into `develop` → staging → pull
request from `develop` into `main`. `develop` is the repository's default
branch, so new pull requests target it; nothing enforces the flow (branch
protection needs a paid plan for a private repository).

Setup, once:

1. A staging database: in Neon, a branch of the production database.
2. In Vercel (Project → Settings → Environment Variables), `DATABASE_URL`
   for the **Preview** environment set to the staging database's pooled
   string, and the production value scoped to **Production** only. The
   other variables (`SANITY_*`, `SUBMIT_FORM_*`) for both; `SITE_URL` for
   Production only. Give Preview its own `ANTHROPIC_API_KEY` with a low
   spend limit, or none.
3. The repository secret `STAGING_DATABASE_URL`: the staging database's
   direct (non-pooled) string.

Every preview deployment, pull requests included, reads the staging
database; none reads production. They show a "STAGING" mark in the corner
(`VERCEL_ENV=preview`, `src/app/layout.tsx`) and send
`X-Robots-Tag: noindex, nofollow` on every response (`next.config.ts`), which
keeps them out of search engines; Vercel only does that for its own
`*.vercel.app` addresses, not for a domain assigned to a branch. Staging is
also at https://demo.tenderly.mn (a CNAME in Cloudflare, DNS only, assigned
to `develop` in Vercel → Domains). Articles come from the same Sanity dataset on both.

The sync workflow never falls back from one database to the other: a
staging run without `STAGING_DATABASE_URL` fails. A staging run still
rewrites the sheet's `Импортын алдаа` tab, since there is one sheet.

Releasing: check the change on staging, merge `develop` into `main` (the
migrate workflow then updates the production database; see "Updating the
code" for the minute it takes), check that its run passed, then run the sync
with target `production` so the signals are recomputed.

### Demo data

The staging site is the public demo (https://demo.tenderly.mn), so its
database holds more than the sheet does: the sheet's rows, unchanged, plus
**invented** rows for every district and aimag the sheet has no project in.
Production never gets them.

```bash
pnpm run demo --base=data/sheets --out=/tmp/demo   # real rows + invented ones
pnpm run import /tmp/demo                          # locally; never a production database
```

- `pnpm run demo` (`scripts/demo.ts`, code in `src/lib/demo/`) writes a
  dataset directory in the sheet's layout and checks it with the importer's
  own validation. The rows are the same on every run (a seeded generator,
  fixed dates in fiscal year 2026), so a re-import adds nothing to the
  "what's new" list. A district stops getting invented rows as soon as the
  sheet has one real project in it.
- Invented projects have IDs like `SBD-2026-D001`. Every invented company has
  "Демо" in its name and a register number from 9000001 up, which the
  organizer's real invitations do not use; every invented source document
  says it is fictional and points at `demo.tenderly.invalid`, which opens
  nothing. Coordinates are left blank.
- The sync workflow does this for target `staging` only: it checks the sheet
  (and rewrites its `Импортын алдаа` tab) as usual, runs `pnpm run demo` on
  the downloaded tabs, and imports the result with `--allow-demo`.
- Guard: with `NODE_ENV=production` the import refuses a directory named
  `demo`, or one holding the generator's `.demo-dataset` file, unless
  `--allow-demo` is given. Only the staging steps of the workflow pass it.
  Do not pass it with the production `DATABASE_URL`.
- The site shows a line above every page while the database holds a demo
  dataset ("Үзүүлэнгийн сайт. … дүүргээс бусад дүүргийн өгөгдөл зохиомол…",
  `src/components/demo-notice.tsx`). It follows the data: the latest import's
  directory was named `demo`. Production, which never imports one, never
  shows it.

Aimags get invented rows the same way: 12 to 20 projects each, set in a few
of the aimag's real soums (`DEMO_SOUMS`), with aimag, soum and state budget
levels.

### Backups and access

The database holds nothing that is not in git: `prisma/migrations/` plus
`data/sheets/` rebuild it with `pnpm db:deploy` and one import. The site
only reads, so the running app can use a database user with `SELECT` only,
and the import and migrations a separate user with write rights (set a
different `DATABASE_URL` for each).

### Before the demo: static generation (not enabled)

The spec plans to switch to static generation before the demo, after
approval. What it takes: remove `dynamic = "force-dynamic"` from
`src/app/layout.tsx`, add `generateStaticParams` returning every project
slug to `src/app/tusul/[slug]/page.tsx`, and optionally `revalidate`; the
two pages that read `searchParams` have to be dealt with first (see
"Rendering behaviour").
Consequences to weigh: `pnpm build` would then need the database (pages are
rendered at build time), and a new import would show only after a rebuild
(or after the revalidate period). In return, pages are served without
touching the database.

## Unresolved assumptions

Open questions for the team, with the default currently implemented:

1. Admin unit code list source — not yet known; sample uses made-up codes.
2. A multi-year project is one `Project` row; `YEAR_ALLOCATION` lines from
   different years are not distinguished.
3. Amounts with möngö are rounded to whole tugrik (original text kept).
4. Company register numbers must be exactly 7 digits.
5. `possibly-overdue` (agreed 2026-11-14) is a DATA_GAP: the contract's end
   date has passed and no handover document was found. Its status never
   depends on the progress percent, and it never says the work is late. "Financing paid after
   the end date" is added as a supporting fact only when a report from a
   later calendar year shows money paid, because a report's percent is that
   year's cumulative total.
6. Page and signal wording in Mongolian, other than possibly-overdue's
   agreed message, was written by the developer and needs the team's review:
   `src/lib/labels.ts`, `src/lib/signals/messages.ts`, `src/lib/steps.ts`.
   Until AdminUnits is filled in, the khoroo filter offers only
   "Тодорхойгүй".
7. Amount columns in the Google Sheet are formatted as *Plain text*, because
   a CSV download uses the displayed value (with `#,##0`, `158.5` would have
   been exported as `159`). If someone reformats them, decimals can be lost
   again without any import error.
8. A financing report's paid amount and the year's budget now have columns
   of their own (`paid_amount`, `year_budget_amount`), but **the live Google
   Sheet does not have them yet**. Until it does, the project page keeps
   reading them from the row's `note`, only in the exact Shilen Dans
   sentence ("…тухайн жилийн төсөв X₮-өөс Y₮ олгогдсон.") and only when
   Y / X matches the stored percent (`src/lib/funding.ts`). Any other
   wording shows "мэдээлэл алга" for both and the note as written.
9. An aimag's projects can be imported and browsed (see "Scope"), but no
   real aimag data exists yet, so the codes, the soum-from-name rule and
   the `AIMAG`/`SOUM` budget levels have only met invented rows. The sheet's
   `budget_level` dropdown still needs the two new values (docs/sheets.md).
10. **What the index is called.** The revised workbook calls the risk index
    "CRI" and keeps "Төсвийн хэрэгжилтийн индекс (ТХИ)" for a separate,
    higher-is-better index that is not built. The pages use "Эрсдэлийн
    индекс". The workbook's `Аргачлал` sheet still describes the earlier
    seven-category formula; the site follows `Үндсэн индекс (14)`.
11. **Publishing a single number.** Every other page here insists a signal
    is a prompt to check. A 0-100 score with a band beside a named project
    is a stronger statement, even though it is rule-based and fully shown.
    The coverage floor is the guard currently in place; whether to publish
    the number at all is the team's call, not a technical one.
12. **Category D would put people in the data model.** Directors, owners and
    convictions are what its indicators read, and the data model holds
    nothing about private individuals today (see "Submissions"). Building
    D1.1, D1.3, D2.1, D2.4 or D2.5 reverses that.
13. **B1.1 and B1.2 need the method thresholds** set by Government
    resolution under article 10.12, with the date each took effect. Without
    them neither contract splitting nor "just under the threshold" can be
    computed.
14. **E1.4 cannot be built as written.** It compares financing against
    physical progress, and every progress row we hold is financial
    execution; no rule may read that as completion (SPEC.md). It needs a
    physical-progress source.

## Provenance of the code

- Written before the hackathon: TODO (team to confirm). The repository was
  started on 2026-11-14 from `SPEC.md`, and every commit so far is dated
  2026-11-14.
- AI tools: Claude Code (Anthropic, model Claude Opus 5.5) wrote the code,
  sample data and documentation from `SPEC.md`, one step at a time.
