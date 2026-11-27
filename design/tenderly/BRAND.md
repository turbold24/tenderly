# Tenderly brand book

Tenderly follows public money for each district project in Ulaanbaatar along four steps: Төсөв → Тендер → Гэрээ → Санхүүжилтийн гүйцэтгэл. Every fact links to its source document and carries a verification status. The interface is Mongolian, read-only and built for phones first.

## Voice

- Calm, factual, evidence first. State what a document says and link to it. Never accuse and never conclude for the reader.
- Write interface copy in Mongolian Cyrillic, sentence case. No exclamation marks, no emoji.
- Say what is missing and why. "Хайгаагүй", "Хайсан, олдоогүй" and "Мэдээлэл алга" are three different facts: never merge them into one "байхгүй".
- A signal is a reason to look, not a finding. Use "Анхаарах" and "Мэдээлэл дутуу". Never "зөрчил", "сэжигтэй" or "анхааруулга".
- Financing is money paid, not work done. Label it "Санхүүжилтийн гүйцэтгэл". Never write "N% дууссан" or any percentage of completion.
- Amounts: thousands separators, a space, then ₮, as in `1,060,199,714 ₮`. An unknown amount reads "дүн тодорхойгүй", never `0 ₮` and never a dash.
- Dates are ISO: `2026-10-31`.
- While data is unverified, every page carries the NoticeBar: "Туршилтын хувилбар. Өгөгдөл баталгаажаагүй."

## Colour

The nine logo colours are kept exactly and listed first. Everything under "Added" is new in this system.

### Kept from the logo palette

| Token | Theme | Value |
| --- | --- | --- |
| `brand` | light | `#0B7A85` |
| `brand` | dark | `#5CC6D0` |
| `on-brand` | light | `#FFFFFF` |
| `on-brand` | dark | `#0E1516` |
| `link` | dark | `#5CC6D0` |
| `bg` | light | `#F4F6F6` |
| `bg` | dark | `#0E1516` |
| `surface` | light | `#FFFFFF` |
| `text` | light | `#0E1516` |
| `text` | dark | `#F2F5F5` |
| `text-muted` | light | `#4A5759` |
| `text-muted` | dark | `#A9B6B8` |
| `border` | light | `#DCE3E4` |

### Added

| Token | Theme | Value |
| --- | --- | --- |
| `brand-hover` | light | `#075961` |
| `brand-hover` | dark | `#86D8E0` |
| `brand-soft` | light | `#E3F3F4` |
| `brand-soft` | dark | `#0F2F33` |
| `brand-border` | light | `#9CCFD4` |
| `brand-border` | dark | `#1F5A61` |
| `link` | light | `#086069` |
| `surface` | dark | `#162022` |
| `surface-muted` | light | `#EDF1F1` |
| `surface-muted` | dark | `#1E2A2D` |
| `border` | dark | `#2C3A3D` |
| `border-strong` | light | `#748487` |
| `border-strong` | dark | `#6F8083` |

### Added: six tones for states (fill, border, text)

| Tone | Light | Dark | Means |
| --- | --- | --- | --- |
| `tone-confirm` | `#E3F3F4` `#9CCFD4` `#075C65` | `#0F2F33` `#1F5A61` `#7FD3DB` | confirmed against a source |
| `tone-neutral` | `#EDF1F1` `#C5CFD1` `#4A5759` | `#1E2A2D` `#3A4A4D` `#A9B6B8` | no judgement yet |
| `tone-strong` | `#E1E7E8` `#748487` `#0E1516` | `#27363A` `#6F8083` `#F2F5F5` | present, stated without colour |
| `tone-gap` | `#EEF1F7` `#75829D` `#3D4963` | `#1C2331` `#6C7A99` `#B7C1D8` | information missing; drawn with a dashed border |
| `tone-attention` | `#F7F0DF` `#D5BE84` `#6A5210` | `#2C2613` `#6B5B25` `#E3CC86` | worth a closer look; never an alarm |
| `tone-rejected` | `#F8ECEA` `#DDAFA6` `#8A2F22` | `#311B18` `#70372E` `#F1AA9E` | a fact that failed verification |

Rules:

- `brand` is for the logo, the primary button, money-trail segments that have data, and the focus ring. For teal text use `link`: it holds 4.5:1 on every surface, `brand` does not on tints.
- On a `brand` fill use `on-brand`. It is white in the light theme and ink in the dark theme, where `brand` is the lighter `#5CC6D0`.
- Body copy is `text`; secondary copy is `text-muted`. Both hold 4.5:1 on `bg`, `surface` and `surface-muted` in both themes.
- Every surface has a `border`. Cards also carry `shadow-card`, a soft shadow that lifts them off `bg`; it never replaces the border. `shadow-md` is for menus and dialogs, `shadow-float` for what floats over the page (the chat panel).
- `ink` is the dark footer surface, with `on-ink` text, `on-ink-muted` for secondary text, `ink-line` for hairlines and `brand-on-ink` for the brand colour. Do not dim `on-ink` with an opacity. It stays dark in both themes. Inside a page it is used once at most, for the headline total on a district overview.
- Reach state colours through the state tokens and the Badge component. Do not pick a tone directly.

## States

Every state is an icon plus a label plus a colour. Colour alone never carries a state.

| Set | State | Label | Icon | Tokens | Look |
| --- | --- | --- | --- | --- | --- |
| Verification | `VERIFIED` | Баталгаажсан | `circle-check` | `verified-bg` `verified-border` `verified-text` | teal, solid |
| Verification | `UNVERIFIED` | Баталгаажаагүй | `circle-dashed` | `unverified-bg` `unverified-border` `unverified-text` | grey, solid |
| Verification | `REJECTED` | Няцаагдсан | `circle-x` | `rejected-bg` `rejected-border` `rejected-text` | red-brown, solid |
| Signal status | `FIRED` | Илэрсэн | `circle-dot` | `fired-bg` `fired-border` `fired-text` | grey, solid, dark text |
| Signal status | `NOT_FIRED` | Илрээгүй | `circle` | `not-fired-bg` `not-fired-border` `not-fired-text` | grey, solid |
| Signal status | `NOT_COMPUTABLE` | Тооцох боломжгүй | `circle-help` | `not-computable-bg` `not-computable-border` `not-computable-text` | blue-grey, dashed |
| Signal category | `ATTENTION` | Анхаарах | `info` | `attention-bg` `attention-border` `attention-text` | sand, solid |
| Signal category | `DATA_GAP` | Мэдээлэл дутуу | `file-question` | `data-gap-bg` `data-gap-border` `data-gap-text` | blue-grey, dashed |
| Search status | `FOUND` | Олдсон | `search-check` | `found-bg` `found-border` `found-text` | teal, solid |
| Search status | `SEARCHED_NOT_FOUND` | Хайсан, олдоогүй | `search-x` | `searched-not-found-bg` `searched-not-found-border` `searched-not-found-text` | blue-grey, dashed |
| Search status | `NOT_SEARCHED` | Хайгаагүй | `search-slash` | `not-searched-bg` `not-searched-border` `not-searched-text` | no fill, dotted |

- `ATTENTION` is sand with the `info` icon. Never red, never orange, never a triangle or an exclamation mark: it is not an alarm and not a verdict.
- `DATA_GAP`, `NOT_COMPUTABLE` and `SEARCHED_NOT_FOUND` share the blue-grey gap tone and a dashed border. They say "information missing", not "problem".
- `NOT_SEARCHED` is the quietest: dotted border, no fill.
- `FIRED` has no hue of its own. The category beside it (`ATTENTION` or `DATA_GAP`) carries the colour.
- `REJECTED` is the only red-brown. It marks a fact that failed verification, never a person or a supplier.

## Type

- One family: Manrope, weights 400, 500, 600 and 700. It has ө, ү and ₮.
- Headings `h1` 28/34 (32/40 from 640px), `h2` 22/28, `h3` 18/24, `h4` 16/22. Text `lead` 18/28, `body` 16/24, `small` 14/20, `meta` 13/18, `caption` 12/16, `micro` 11/16. Control labels `control` 15/20. Amounts `amount-xl` 36/42, `amount-lg` 24/30, `amount` 16/24, `amount-sm` 14/20. `display` 40/46 and `display-lg` 48/56 are for the heading of a landing page.
- Use a step of the scale, never a size of your own. `lead` is the introduction under a page heading; `meta` is a secondary fact under a value (a register number, a retrieved date).
- Every amount carries `font-variant-numeric: tabular-nums` and never wraps.
- Body copy is never below 16px on phones. Nothing is below 12px except `micro`, which is for keycaps, counts inside a map tile and overline labels: never a sentence.

## Layout

- Mobile first: design at 375px, then widen at `screen-sm` 640px, `screen-md` 768px, `screen-lg` 1024px.
- Page gutter is `space-4` on phones and `space-6` from 640px. Content is at most 1280px wide; running text keeps a measure of about 65 characters.
- A card is the `card()` class (`components/card.ts`): `surface`, `border`, `radius-xl`, `shadow-card`. Only its padding varies: `lg` 16px and 24px from 640px (the default), `md` 16/20 for a panel beside others, `sm` 16 for a toolbar, `tile` for a one-line fact, `none` where a table or an image runs to the edge.
- Running text is `max-w-prose` (65ch); `max-w-prose-wide` (75ch) beside figures.
- Use only `space-1` to `space-12`. Radius: `radius-sm` badges, `radius-md` controls, `radius-lg` buttons and icon tiles, `radius-xl` cards, `radius-full` filter chips only.
- Anything tappable is at least `tap-min` (44px) high and wide.
- Focus is a solid 2px `focus` ring, 2px away from the element, on every interactive element. Never remove it.
- A switch between two to four views of the same thing is the segmented control (`components/segmented-control.tsx`): one bordered box, the chosen item filled `brand-soft` with `link` text. It is `Tabs` with `segmented` when each choice has a panel.
- Motion: `duration-fast` 120ms, `duration-base` 200ms, `duration-slow` 350ms; `ease-standard` for entrances and `ease-overshoot` for the one thing that pops (the chat launcher). The splash, the ticker and the empty-state drawings are choreographed and keep their own timings. All motion stops under `prefers-reduced-motion`.
- Layers, lowest first: `z-raised` 10, `z-dropdown` 20, `z-header` and `z-popover` 30, `z-notice` 40, `z-overlay` 50, `z-splash` 60. Use the name, not a number.
- In-page tabs use the `Tabs` component: the selected tab carries a 2px `brand` line (or a `brand` fill on its icon tile), arrow keys move between tabs, and every panel is rendered in the page with the others hidden. Tabs that are separate pages (Аргачлал / Өгөгдлийн бүрдэл) stay plain links.

## Logo

- The logo is the wordmark alone: "Tenderly" followed by a full stop in `brand`. There is no symbol.
- Use the files in `logo/`. `tenderly-wordmark.svg` on light surfaces, `tenderly-wordmark-on-dark.svg` on dark ones; the `-tagline` files where the tagline sits under the name.
- Where the name cannot fit (site icon, app icon, avatar) use the "T." monogram: the `tenderly-monogram` files. `logo/icon.svg` is the site icon; it follows the browser's theme.
- Keep clear space of half the cap height on every side. Smallest wordmark: 16px high. Smallest monogram: 16px.
- The full stop is the only coloured part. Do not colour a letter, recolour the stop, outline, rotate or add effects. Do not retype the name in live text: it is outlined artwork.
- The header stays at the top of the page. It shows the wordmark, the main links, the search button and the "Төслүүд үзэх" button; each control is at least 44px high. The scope switcher (the city or one district) sits at the end of the notice bar above the header, as plain text with a chevron, and scrolls away with it. The tagline "Төсвөөс санхүүжилт хүртэлх мөнгөний мөр" sits under the wordmark in the footer.

## Scope

- Three levels: the country (the home page, with the map of the 21 aimags and the capital), the city (`/aimag/ulaanbaatar` and the city-wide lists) and one district. The scope switcher names all three.
- Every list page exists city-wide and per district. Above the `h1` a line in small capitals names the scope: "Улаанбаатар хот" or "Баянзүрх дүүрэг".
- A district without data is shown with a dashed border and "Өгөгдөл ороогүй". Do not promise a date and do not write "удахгүй".
- A count beside a step is "79 / 119", never a percentage of completion.
- The national map on the home page draws the aimags from a simplified general outline and names its source. An aimag with data is filled `brand` and carries a callout on the map, a button with its name and project count that opens it; one without is grey and says "Өгөгдөл ороогүй". Names are drawn on the map only where they reach 12px (from 1280px); below that a name tag at the selected shape and the list beside the map name them.
- The district map on the city page draws the real outlines, each district where it is; no district is moved into an inset or redrawn as a diagram. A district with data is filled `brand`, one without is grey. The caption names the source of the boundaries (the licence requires it).

## The fold

The money trail is drawn as one strip folded at every step. MoneyTrailStepper shows it: one strip, four segments, the same 45° slit between them. A segment changes state (solid, dashed rails, dotted rails) but the strip never breaks. Do not use the slit anywhere else as decoration.

## Iconography

- Lucide icons, 24px grid, 2px stroke, round caps, drawn with `currentColor`. In the app import the same names from `lucide-react`.
- 14px in badges, 16px inline, 20px in buttons and empty states.
- An icon beside a label is decoration: `aria-hidden="true"`. An icon alone needs an `aria-label` on its button.
- No emoji, no illustration, no photographs.
