# Төсвийн мөр (tusviin-mur)

A public, read-only civic web app that follows the money for projects
funded by the Bayanzurkh district budget (Ulaanbaatar): budget approved →
tender → contract → progress. Every fact links to its source document, and
rule-based signals point out things worth checking. Signals are prompts to
check, never proof of wrongdoing.

Status: **Step 1 of 4** (data model, import, sample data). The signal engine
and the web pages are not built yet.

> **Known gap:** the sheet contract ([docs/sheets.md](docs/sheets.md)) and its
> column template ([data/template/](data/template/)) were updated after Step 1.
> The importer, schema and `data/sample` still use the Step 1 column names and
> do not yet accept CSVs exported under the contract.

## Requirements

- Node.js ≥ 22.12, pnpm 11
- PostgreSQL (any recent version; developed on 18)

## Setup

```bash
pnpm install                 # also runs `prisma generate`
cp .env.example .env         # then set DATABASE_URL and TEST_DATABASE_URL
pnpm db:deploy               # apply migrations to DATABASE_URL
```

## Importing data

```bash
pnpm run import data/sample --as-of=2026-11-14
```

Use `pnpm run import`, **not** `pnpm import`: `pnpm import` is a built-in
pnpm command (it converts lockfiles) and never reaches our script.

What the import does (`scripts/import.ts`, code in `src/lib/import/`):

1. Reads one CSV per table from the directory: `admin_units`,
   `source_documents`, `projects`, `budget_lines`, `tenders`, `bids`,
   `contracts`, `progress_reports`. All eight must exist.
2. Validates every file with zod, plus cross-row rules (unique IDs,
   references, winner bids must be `VALID`, bid counts, …). On any error it
   prints `file row N, column: reason` for every problem, exits non-zero and
   does not touch the database.
3. Replaces all tables in one transaction. If anything fails, the previous
   dataset stays exactly as it was. Running it twice with the same files
   gives the same result.
4. Records an `ImportRun` (only the latest is kept). `--as-of` sets "today"
   for this import and its signals; the default is today's date in
   Ulaanbaatar.

Exit codes: `0` imported, `1` invalid data or database error (nothing
changed), `2` bad command line, `3` refused for safety.

Safety: when `NODE_ENV=production`, the import refuses to run without
`--allow-production`, always refuses a directory named `sample`, and refuses
any data whose names carry the sample marker "ЖИШЭЭ".

The PM–developer contract for the Google Sheet export is
[docs/sheets.md](docs/sheets.md) (in Mongolian). Column names come from the
sheet itself, exported to [data/template/](data/template/).

## Data

- `data/sample/` — three **fictional** projects for development. Every name
  starts with "ЖИШЭЭ", every URL is on the reserved `example.org` domain, and
  company register numbers are `000000X`, so none of it can be mistaken for a
  real organisation. Designed to exercise different states:

  | Project | Exercises |
  | ------- | --------- |
  | P001 ЖИШЭЭ Цэцэрлэгийн барилгын өргөтгөл | Complete chain: approved + amended budget, verified tender with a complete bid list (one valid bid at 99.3% of the tender budget), contract, progress, handover |
  | P002 ЖИШЭЭ Гудамжны гэрэлтүүлэг | Missing tender (the only candidate was `REJECTED`); conflicting amendments on the same date (budget unresolved); lines at two budget levels and both scopes |
  | P003 ЖИШЭЭ Спорт талбайн засвар | Unverified manual tender link; incomplete bid list (2 of 4 bids, one with unknown evaluation); extended contract past its new end date, not handed over |

- `data/sheets/` — real data exported from the team's Google Sheet. Not added
  yet. Values there are never invented or edited by hand outside the sheet.

### Sources

- **Admin unit codes**: TODO — confirm which official territorial code list
  is used (see open questions below).
- Budget, tender, contract and progress facts: each row cites a
  `SourceDocument` (URL, publisher, retrieval date).

## Data model notes

See `prisma/schema.prisma`. Choices beyond the original spec:

- **Hand-chosen text IDs** (`D001`, `P001`, `T001`) for the tables other tabs
  refer to; other tables have generated IDs that are not stable across
  imports. A project's public URL uses its `slug`, never an ID.
- **Every amount keeps its unit and the text as typed** (`amountMnt`,
  `amountUnit`, `originalAmountText` and the same for tender budgets and bid
  prices). Conversion uses exact integer arithmetic; up to 2 decimals of
  tugrik are rounded half-up to a whole tugrik.
- **Contract extensions and handovers cite their own documents**
  (`extensionSourceDocumentId`, `handoverSourceDocumentId`), because those
  facts come from an amendment or an acceptance act, not from the contract.
- **Enums** for document type, procurement method, tender status and admin
  unit level, so the sheet can use dropdowns.
- **Missing vs. verified negative**: a blank cell always means "not known".
  Explicit values carry checked findings: `bidListStatus` `COMPLETE` vs
  `PARTIAL`/`UNKNOWN`, `evaluationStatus` `UNKNOWN`, tender
  `verificationStatus` `REJECTED` (checked and wrong), and
  `reportedBidderCount` (blank = unknown, `0` = a document says no bids).
- Validation rules beyond the spec are listed in `tests/validate.test.ts`.

## Tests

```bash
pnpm test
```

Unit tests need no database. The database tests (load, reload, rollback)
run only when `TEST_DATABASE_URL` is set; they migrate and wipe that
database, and refuse to run if it equals `DATABASE_URL`.

## Rendering behaviour

TODO (Step 3).

## Budget selection algorithm

TODO (implemented and documented with the pages).

## Unresolved assumptions

Open questions for the team, with the default currently implemented:

1. Admin unit code list source — not yet known; sample uses made-up codes.
2. A multi-year project is one `Project` row; `YEAR_ALLOCATION` lines from
   different years are not distinguished.
3. Amounts with möngö are rounded to whole tugrik (original text kept).
4. Company register numbers must be exactly 7 digits.

## Provenance of the code

- Written before the hackathon: TODO (team to confirm). The repository was
  started on 2026-11-14 from `SPEC.md`.
- AI tools: Claude Code (Anthropic, model Claude Opus 5.5) wrote the code,
  sample data and documentation from `SPEC.md`, one step at a time.
