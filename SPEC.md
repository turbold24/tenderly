# Төсвийн мөр — build spec

You are building "Төсвийн мөр" (repo: `tusviin-mur`), a public, read-only civic
web app for an anti-corruption hackathon in Mongolia. For each project funded
by the Bayanzurkh district budget (Ulaanbaatar), it shows one page tracing the
money: budget approved → tender → contract → progress. Every fact links to its
source document, and rule-based signals point out things worth checking.
Signals are prompts to check, never proof of wrongdoing.

Before writing code: read this whole spec, propose a short plan, list any
schema changes you would make and why, and ask me about anything ambiguous.
Then do Step 1 only (see "Order of work").

The data model must fit the real Google Sheet a non-technical teammate fills
in by hand. Prefer a schema that is easy to fill in correctly over one that is
elegant.

## Stack

- Next.js (App Router, TypeScript strict), Tailwind, Prisma, PostgreSQL, zod,
  vitest, pnpm. One app, no separate backend.
- No auth, no user tables, no admin UI, no cron/queues, no AI features.
- Rendering: dynamic server rendering for now. `pnpm build` must succeed with
  no reachable PostgreSQL database; verify this and document the actual
  rendering behaviour in README.md.
- Keep every page compatible with static generation (data access only in
  server components, nothing request-specific). Do not enable static
  generation or ISR until I approve it; we plan to switch before the demo.
- All UI copy in Mongolian (Cyrillic). Code, comments, commits in English.

## Data model (Prisma)

Money is BigInt in MNT (tugrik). Companies only: never store data about
private individuals.

- **AdminUnit**: code (PK, official territorial code), name, level,
  parentCode?. Reference data; the source of the code list is documented once
  in README.md, not per row.
- **SourceDocument**: id, url, archiveUrl?, filePath?, publisher, title,
  docType, publishedAt?, retrievedAt, sha256?
- **Project**: id, slug (unique), name, adminUnitCode, fiscalYear, lat?, lng?,
  locationNote? (how the coordinates were determined). A project's name and
  location come from its budget line's source document.
- **BudgetLine**: projectId, kind (APPROVED | AMENDED),
  amountScope (TOTAL_COST | YEAR_ALLOCATION),
  budgetLevel (DISTRICT | CAPITAL | STATE), amountMnt, originalAmountText,
  resolutionNo, decidedAt, sourceDocumentId, sourcePage?
- **Tender**: projectId, tenderCode, invitationId?, procuringEntity, method,
  budgetAmountMnt?, publishedAt?, openedAt?, status,
  matchMethod (CODE | NAME | MANUAL),
  verificationStatus (VERIFIED | UNVERIFIED | REJECTED), verifiedAt?,
  linkNote?, bidListStatus (COMPLETE | PARTIAL | UNKNOWN),
  reportedBidderCount?, sourceDocumentId
- **Bid**: tenderId, supplierRegister, supplierName, priceMnt?,
  evaluationStatus (VALID | ELIMINATED | UNKNOWN), isWinner (boolean),
  comment?, sourceDocumentId
- **Contract**: projectId, tenderId?, supplierRegister, supplierName,
  amountMnt, signedAt?, startDate?, endDate?, extendedEndDate?, handedOverAt?,
  sourceDocumentId, sourcePage?
- **ProgressReport**: projectId, reportDate, percent, note?, sourceDocumentId,
  sourcePage?
- **Signal**: projectId, ruleId, ruleVersion, category (DATA_GAP | ATTENTION),
  status (FIRED | NOT_FIRED | NOT_COMPUTABLE), inputs (Json), computedAt
- **ImportRun**: id, ranAt, asOfDate, sourceDir. Keep only the latest
  successful run.

## Source provenance

- Every displayed factual claim must be traceable to a SourceDocument.
- BudgetLine, Tender, Bid, Contract and ProgressReport rows each require a
  sourceDocumentId.
- Manually entered information is never shown as verified without a
  documented source.
- Never fabricate documents, URLs, dates, amounts, or project facts.
- Show an archived-copy link only when archiveUrl exists.
- Distinguish missing data from a verified negative finding, in the data
  model and in the UI.

## Budget rules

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

## Import (`scripts/import.ts`, run as `pnpm import <dir>`)

- Reads one CSV per table from `<dir>`: admin_units, source_documents,
  projects, budget_lines, tenders, bids, contracts, progress_reports.
- Validates ALL files with zod before touching the database. On error: print
  file, row number, field, reason; exit non-zero; change nothing.
- Validation includes cross-row rules: a bid with isWinner = true must have
  evaluationStatus VALID; foreign keys must resolve.
- Replaces all tables in a single transaction (atomic, idempotent full
  reload). A failed import must leave the previous successful dataset intact.
- Amount columns come with a unit column (MNT | THOUSAND_MNT | MILLION_MNT);
  normalize to MNT and keep the original text.
- Records the ImportRun; asOfDate defaults to today, overridable with
  `--as-of=YYYY-MM-DD`. Import and signal generation use the same asOfDate.
- After loading, runs the signal rules and writes Signal rows (Step 2).
- Safety: when NODE_ENV=production, refuse to run without
  `--allow-production`, and always refuse a directory named `sample`.
- `data/sheets/` = real data exported from our Google Sheet (I will add it).
  `data/sample/` = 3 fictional projects you create for development, every
  name prefixed "ЖИШЭЭ", designed to exercise different states (complete
  chain, missing tender, incomplete bid list, extended contract).
  Never mix the two; never invent values in `data/sheets`.
- Write `docs/sheets.md`: for each CSV, every column, its type, allowed
  values, whether required, and an example. This becomes the template for the
  person filling in the Google Sheet, so write it for a non-developer.

## Signals (`src/lib/signals`, pure functions, unit-tested)

Each rule returns FIRED | NOT_FIRED | NOT_COMPUTABLE plus the inputs it used.
Thresholds live in one config file. Tenders with verificationStatus REJECTED
are ignored everywhere. "Today" is ImportRun.asOfDate, never the system clock.
Never infer the number of bidders from imported Bid rows alone. "Latest
progress report" always means the one with the greatest reportDate.

1. **tender-unverified** (DATA_GAP): the project has a budget line but no
   tender with verificationStatus VERIFIED.
2. **progress-stale** (DATA_GAP): a contract exists with startDate <= asOfDate
   AND no handedOverAt AND the latest progress report is missing or older
   than 90 days before asOfDate. NOT_COMPUTABLE if there is no contract or no
   startDate (work may not have started).
3. **weak-competition-near-budget** (ATTENTION): bidListStatus is COMPLETE AND
   exactly one bid has evaluationStatus VALID AND
   contract.amountMnt / tender.budgetAmountMnt >= 0.98. UNKNOWN bids never
   count as valid; zero valid bids does not fire. NOT_COMPUTABLE if
   bidListStatus is not COMPLETE, the contract or tender budget is missing,
   or the tender has more than one contract or an ambiguous contract link.
4. **possibly-overdue** (ATTENTION): (extendedEndDate ?? endDate) < asOfDate
   AND no handedOverAt AND the latest progress percent < 100.
   NOT_COMPUTABLE if the end date is missing, there is no progress report, or
   the latest report is stale by rule 2's threshold (then rule 2 carries the
   message instead). Wording must say "possibly overdue according to the
   report of <reportDate>", never a confirmed contractual delay.

## Pages (Step 3)

- `/` : one-sentence explanation; totals (projects, total effective
  TOTAL_COST budget, projects with a FIRED ATTENTION signal); project list
  with a khoroo filter. No map yet.
- `/tusul/[slug]` : project header; a 4-step timeline (Төсөв, Тендер, Гэрээ,
  Явц). Each step shows its facts, source link, archived-copy link if any,
  retrievedAt, and a state badge: "Баталгаажсан", "Баталгаажаагүй холбоос",
  or "Мэдээлэл дутуу". Progress percent is always shown with its reportDate.
  Below: signals grouped as "Мэдээлэл дутуу" and "Анхаарал шаардсан", each
  with its formula and actual inputs (e.g.
  "298,000,000 / 300,000,000 = 99.3% ≥ 98%") and the text
  "Энэ нь зөрчлийн нотолгоо биш, шалгах шаардлагатай үзүүлэлт."
  NOT_COMPUTABLE signals are shown as "Тооцох боломжгүй" with the reason.
- Shared header/footer; the footer shows the data as-of date and the same
  disclaimer. Clean, readable, mobile-first; no component library needed.

## Out of scope (do not build)

Signals list page, methodology page, CSV export, map, document archiving
script, tender API fetcher, Telegram bot, chatbots or AI-generated scores.

## Tests

Cover: CSV validation errors, winner/evaluation consistency, unit
normalization, effective budget with amendments, conflicting same-date
amendments, mixed budget scopes and levels, incomplete bid lists, zero valid
bids, tenders with multiple contracts, missing documents, contract
extensions, handed-over projects, projects not yet started, stale progress
reports, and all three signal statuses for every rule.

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
  `pnpm import data/sample` loads all tables.
- **Step 2**: signal engine wired into the import, with unit tests.
  Done when: every rule is tested in all three statuses.
- **Step 3**: the two pages.
  Done when: `pnpm build` passes without a database and all sample projects
  render.
- **Step 4**: end-to-end check (import → signals → pages) and deployment
  notes.
