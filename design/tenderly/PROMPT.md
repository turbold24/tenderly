# Implement the Tenderly logo and design system

You are working in the Tenderly repo: a public, read-only civic site with a Mongolian UI, built with Next.js App Router and Tailwind and live on Vercel. It follows public money for each district project along four steps: Төсөв → Тендер → Гэрээ → Санхүүжилтийн гүйцэтгэл. Most visitors are on phones.

The design handoff is in `design/tenderly/`. It is the single source of truth for this task. Apply it to the existing app: tokens, typeface, logo and UI components. This is a UI change only.

## Read first, in this order

1. `design/tenderly/BRAND.md`: the rules for voice, colour, states, type, layout and logo.
2. `design/tenderly/tokens.css`, then `tailwind-v4.css` or `tailwind-v3.config.txt`, whichever matches the Tailwind version installed here. `docs/tailwind-theme.md` explains the utility names (`text-fg`, `border-line`, `bg-verified-bg`).
3. `design/tenderly/states.json`: the eleven states with their token, Mongolian label, icon and border style.
4. For each component: `components/<Name>/README.md` (usage, do and don't, accessibility), `components/<Name>/reference.html` (exact markup, in light and dark, at 375px and desktop), `screenshots/<Name>.png` (what it must look like) and `components.css` (the CSS behind the reference classes).
5. `logo/README.md` and the SVG files beside it.
6. `docs/assumptions.md` (choices nobody specified) and `docs/contrast.md`.

## Before you change anything

Inspect the repo, then give me a plan of at most 15 lines: the Tailwind version, where the global stylesheet and root layout are, which existing components map to which design-system component, what is missing, and the files you will touch. Then carry on without waiting for me, unless you hit a stop condition below.

## What to build

1. **Tokens.** Put the custom properties from `tokens.css` into the global stylesheet unchanged, outside any `@layer`. Add the matching Tailwind theme. Replace hard-coded colours, radii and shadows in existing components with token utilities. Do not add `dark:` variants for colour: the utilities read the variables. Exclude `design/` from Tailwind's content scan.
2. **Theme.** Light by default, dark when the operating system asks for it (the last block in `tokens.css`). `data-theme="light"` or `"dark"` on `<html>` overrides. No theme toggle unless the app already has one.
3. **Type.** Manrope through `next/font/google` with subsets `latin`, `latin-ext`, `cyrillic`, `cyrillic-ext` (₮ is in `latin-ext`; ө and ү are in `cyrillic-ext`), weights 400, 500, 600, 700, exposed as `--font-manrope`. Set `<html lang="mn">`. Amounts use tabular numerals.
4. **Logo.** The logo is the wordmark alone: "Tenderly" with a full stop in `brand`. There is no symbol anywhere. Build one `Logo` component that inlines the two paths of `logo/tenderly-wordmark.svg`, filling the name with `var(--text)` and the full stop with `var(--brand)`, so one SVG serves both themes. Copy the path data exactly; never retype the name as live text. Copy `logo/icon.svg` to `app/icon.svg` and remove any older favicon, logo symbol or logo image.
5. **Components.** Build or restyle these as React components, in the repo's existing component folder and naming style: NoticeBar, SiteHeader, SiteFooter, MoneyTrailStepper, StepCard, Amount, FinancingBar, BidTable, Badge, SignalCard, SourceList, ProjectList (row, search, filters), Button, Link, Field.
   - Server components by default. Client components only where there is state: the header menu and the filters.
   - Style with Tailwind utilities bound to the tokens. Where utilities express the reference poorly (the stepper's clip-path slits and its dashed and dotted rails, the bid table's phone layout), copy that CSS from `components.css` into `@layer components` under the same `td-` class names instead of approximating it.
   - The reference CSS uses container queries so that a 375px preview behaves like a phone. In the app use `sm:` (640px) for page layout. Keep the container query on FinancingBar, which also sits in narrow columns.
   - Build one state map (for example `lib/states.ts`) from `states.json` and let it drive Badge, StepCard, SignalCard and the stepper. Map the app's existing enums onto it; do not repeat labels inside components.
   - Icons come from `lucide-react`, by the names in `states.json`. If the installed version has renamed one, use its current name for the same glyph.
6. **Wire it in.** Root layout: NoticeBar, SiteHeader, the page, SiteFooter. Project list page: ProjectList. Project page: MoneyTrailStepper at the top, one StepCard per step, BidTable inside Тендер, FinancingBar inside Санхүүжилтийн гүйцэтгэл, then SignalCards and SourceList. Use the app's real data. The values in the references are samples.

## Rules that must hold

- Colours are the exact token values. Never show a state by colour alone: every state has its icon and its Mongolian label.
- ATTENTION is sand with the `info` icon. Never red or orange, never a triangle or an exclamation mark: it is not an alarm and not a verdict.
- DATA_GAP, NOT_COMPUTABLE and SEARCHED_NOT_FOUND read as "information missing" (dashed blue-grey), not as a problem. NOT_SEARCHED has no fill and a dotted border.
- The stepper always shows four steps in this order: Төсөв, Тендер, Гэрээ, Санхүүжилтийн гүйцэтгэл. Each is "has data", "searched, not found" or "not searched". A step without data stays in the strip.
- An empty state says why it is empty: "Хайгаагүй", "Хайсан, олдоогүй" or "Мэдээлэл алга". Never merge them.
- Amounts: `1,060,199,714 ₮` (comma thousands, a space, then ₮). Compact form in lists only (`1.06 тэрбум ₮`, `363.9 сая ₮`), with the full amount in `title` and in screen-reader text. An unknown amount reads "дүн тодорхойгүй", never `0 ₮` and never a dash.
- The financing bar is labelled "Санхүүжилтийн гүйцэтгэл". It shows the amount paid against the year's budget, with the report date. It has no percentage and never says "N% дууссан".
- The bid table does not scroll sideways at 375px.
- A signal built on unverified data carries the marker "баталгаажаагүй өгөгдөл дээр суурилсан".
- Notice bar text, exactly: "Туршилтын хувилбар. Өгөгдөл баталгаажаагүй."
- Tagline, exactly: "Төсвөөс санхүүжилт хүртэлх мөнгөний мөр".
- Every interactive element is at least 44 by 44px, reachable by keyboard, and shows the 2px `focus` ring with a 2px offset. Follow the roles and labels in each component README.
- Tone: calm, factual, never accusatory. Do not add copy that judges.
- Mongolian strings exactly as in the references. Do not invent data, state labels or placeholder content. Where the app lacks a field a component needs, show the documented empty state.

## Out of scope

- No changes to the database, queries, API routes, data ingestion or URLs.
- No new pages, analytics or animation. No new libraries except `lucide-react`.
- Do not deploy to production or push to the production branch. A preview deployment from the branch is fine.

## Stop and ask me if

- The app's state enums do not match the eleven in `states.json`.
- The repo already has a token or theme system (shadcn variables, for example) and merging the two is not obvious.
- A component needs data the app does not have and its README's empty state does not cover the case.
- You cannot tell the Tailwind version from the lockfile.

## Git

- Work on a branch named `feat/design-system`. Small conventional commits (`feat(ui): …`, `refactor(ui): …`), roughly one per numbered step above.
- No "Co-Authored-By" trailer and no "Generated with Claude Code" footer.
- Open the pull request against `develop` if that branch exists, otherwise against the default branch. Do not merge it.

## Verify before you say it is done

- Typecheck, lint and `next build` pass.
- Check a few utilities in the compiled CSS: `bg-surface` resolves to `var(--surface)`, `shadow-sm` to `var(--shadow-sm)`, `rounded-md` to 8px, `text-h1` to 28px/34px.
- Run the app. Screenshot the project list page and one project page at 375px and at 1280px, in light and in dark. Compare every component with `screenshots/<Name>.png` and fix differences in spacing, colour, type and state styling.
- At 375px nothing scrolls sideways.
- Tab through the header, the filters, a step card and the bid table: the focus ring is visible and the order makes sense.
- ₮, ө and ү render in Manrope, not in a fallback font.

## Report

Finish with: the files you changed; each component as done, partial or not started; every place you deviated from the design and why; and what you could not verify.
