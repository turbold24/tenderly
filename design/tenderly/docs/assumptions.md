# Assumptions

Every choice below was made without being specified. Change any of them and the tokens follow.

## Type

- The typeface is Manrope. Onest, used in the first logo drafts, has no ₮ (U+20AE). Manrope has ₮, ө, ү and tabular numerals and is on Google Fonts. The logo is Manrope ExtraBold 800 as outlines, so the app does not load weight 800.
- Weights 400, 500, 600, 700. The type scale values are mine.
- Fonts in this system are static woff2 files so the previews render offline; the app should load Manrope with `next/font/google`.

## Colour

- Only nine values existed: `#0B7A85`, `#5CC6D0`, `#0E1516`, `#4A5759`, `#A9B6B8`, `#F2F5F5`, `#FFFFFF`, `#DCE3E4`, `#F4F6F6`. Every other value is new: the Colour section lists them. Version 2 keeps the nine and replaces the rest with six ramps (teal, slate, honey, indigo, brick, plum) on one lightness scale.
- In the dark theme `brand` is `#5CC6D0`, the logo's on-dark colour, with ink text on it.
- `link` is a darker teal than `brand` in the light theme so that links pass 4.5:1 on tinted surfaces.
- Eleven states share six tones (`NOT_SEARCHED` uses none). `VERIFIED` and `FOUND` share teal; `UNVERIFIED` and `NOT_FIRED` share grey; `NOT_SEARCHED` has no fill; `DATA_GAP`, `NOT_COMPUTABLE` and `SEARCHED_NOT_FOUND` share the dashed indigo; `FIRED` is a strong grey with no hue.
- The notice bar uses the brand tint, not a warning colour.
- Dark mode switches on a `data-theme` attribute. With no attribute, `tokens.css` in this handoff follows the operating system.

## Wording

- This documentation is in English; all interface copy is Mongolian.
- State labels: Баталгаажсан, Баталгаажаагүй, Няцаагдсан, Илэрсэн, Илрээгүй, Тооцох боломжгүй, Анхаарах, Мэдээлэл дутуу, Олдсон, Хайсан, олдоогүй, Хайгаагүй.
- Bid evaluation labels "Шалгарсан" and "Хасагдсан", and the "Хоёрдогч эх сурвалж" marker, are tags that reuse the badge shape. They are not state tokens.
- Empty-state sentences, the helper line "Мөнгөн гүйлгээг харуулна, ажлын явцыг биш." and the button labels are my wording.
- Navigation: "Төслүүд", "Аргачлал", "Тухай" in the header; "Аргачлал", "Эх сурвалж", "Тухай" in the footer. The link targets are placeholders.
- Compact amounts: up to two decimals of тэрбум, one decimal of сая, trailing zeros dropped (`1.06 тэрбум ₮`, `363.9 сая ₮`); from a thousand тэрбум the unit is их наяд (`1.24 их наяд ₮`). The full amount is in `title` and in screen-reader text.
- Dates are ISO (`2026-10-31`).

## Sample content

- Only the given project, amounts, bid counts and report date are used as data.
- Supplier names, source titles, publishers and retrieved dates were not given, so they appear as bracketed placeholders such as `[Нийлүүлэгч 1]` and `[баримтын гарчиг]`. The two eliminated bids show "дүн тодорхойгүй" because their prices were not given.
- The stepper needs all three states, so the examples set Төсөв to "Хайгаагүй" and Гэрээ to "Хайсан, олдоогүй". These are demonstration states, not facts about the project.
- Signal messages are illustrative. They restate the sample facts (3 bids, 2 eliminated) and the demonstration states. No real signal rule is implied.
- Хороо filter options are the two khoroo in the project name.

## Scales and behaviour

- Spacing 4, 8, 12, 16, 24, 32, 48. Radius 4, 8, 12 and a pill. Two shadows. Border widths 1 and 2. Breakpoints 640, 768, 1024. Content width 1120 (the app uses 1280: see below).
- Focus ring: 2px solid `focus`, 2px offset.
- The financing bar is two compared bars (budget outlined, paid solid) with no percentage.
- The bid table is one table that restacks below 640px.
- Filters are native selects; the chip is an alternative for multi-select filters.
- Icons are Lucide 0.441.0. The icon chosen for each state is my choice.

## Format

- Components are HTML and CSS references in `components.css` with the class prefix `td-`. There is no React bundle: the app builds its own components from the tokens and these references.
- The reference CSS switches layout with container queries so that a 375px preview behaves like a phone. In the app use Tailwind's `sm:`, `md:` and `lg:` or `@container`.
- Previews show "desktop" at 926px.
- Tailwind's version was not given, so the theme is provided for both v4 and v3.
- The logo is the wordmark with the teal full stop and no symbol, matched to the reference image: Manrope ExtraBold, letter-spacing -0.01em. The system was first built around a symbol (logo D); its palette is unchanged.
- The "T." monogram for sizes where the name cannot fit is mine: it was not in the reference image.
- The 45° slit in MoneyTrailStepper came from that symbol. It stays as the stepper's own motif.

## What the app changed

The app (`src/app/globals.css`, `src/components`) is the source of truth. It differs from the original handoff as follows; `tokens.css`, `tailwind-v4.css` and `BRAND.md` carry these changes.

- Light only. `globals.css` holds the light values and sets `color-scheme: light`; the dark values in `tokens.css` and `docs/` are the original proposal and are not maintained. Tokens the app added have no dark values.
- Content width is 1280, not 1120.
- Colour: `ink`, `on-ink`, `on-ink-muted`, `ink-line` and `brand-on-ink` for the dark footer and figure cards.
- Shadows: `shadow-card` on every card, `shadow-float` on the chat panel. `shadow-sm` is not used.
- Radius: `radius-xl` 16 for cards.
- Type: `lead` 18/28, `meta` 13/18, `micro` 11/16, `control` 15/20, `amount-xl` 36/42, `display` 40/46, `display-lg` 48/56; `h1` is 32/40 from 640px.
- Motion and layers are tokens: three durations, two easings, seven named layers.
- Width: `max-w-prose` (65ch) and `max-w-prose-wide` (75ch) for running text.
- Components built since, without a folder under `components/` here: the card class, `Tabs`, the segmented control, `Pagination`, `PageHead` and `StatTile`, the chat panel, the maps, the empty-state drawings.
- Not carried into the app's stylesheet, because nothing reads them there: `--screen-*`, `--tap-min`, `--container-max`, `--radius-full`, `--shadow-sm`. Their values still hold (Tailwind's `sm`/`md`/`lg`, `min-h-11`, `max-w-page`, `rounded-full`).
