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

Version 2. The nine logo colours are kept exactly. Around them sit six ramps on one lightness scale, so a step means the same contrast in every hue.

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

### Ramps

Each ramp runs 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950: `teal-50` to `teal-950` and so on.

| Ramp | Used for | 50 | 200 | 500 | 600 | 800 |
| --- | --- | --- | --- | --- | --- | --- |
| `teal` | brand, confirmed | `#EEF9FB` | `#B1E6EC` | `#1D97A3` | `#0B7A85` | `#00494F` |
| `slate` | surfaces, borders, muted text | `#F5F7F8` | `#D4DDDD` | `#7C898B` | `#606F71` | `#324345` |
| `honey` | attention, risk levels | `#FDF6E8` | `#F3D79E` | `#A77F19` | `#87660C` | `#523C01` |
| `indigo` | information missing | `#F4F7FE` | `#CFDAFD` | `#6D80CE` | `#5365B3` | `#2E3A74` |
| `brick` | rejected | `#FFF4F2` | `#FDCEC6` | `#D15D4D` | `#B43F30` | `#702016` |
| `plum` | data visualisation only | `#FCF4FA` | `#F1CFE8` | `#B269A3` | `#954E87` | `#5D2953` |

In every ramp: 800 on 50 is 9:1 or more, 700 on 100 is 6:1 or more, white on 600 is 5:1 or more, and ink (`text`) is the text colour on steps 50 to 500.

### Semantic colours

| Token | Light | Dark |
| --- | --- | --- |
| `brand-hover` | `#036169` (teal-700) | `#86D8E0` |
| `brand-soft` | `#D8F3F6` (teal-100) | `#0F2F33` |
| `brand-border` | `#B1E6EC` (teal-200) | `#1F5A61` |
| `link` | `#036169` (teal-700) | `#5CC6D0` |
| `surface` | `#FFFFFF` | `#162022` |
| `surface-muted` | `#E8EEEF` (slate-100) | `#1E2A2D` |
| `border-strong` | `#7C898B` (slate-500) | `#6F8083` |
| `ink` | `#13262A` | `#162022` |
| `on-ink`, `on-ink-muted`, `ink-line` | `#F2F5F5`, `#BAC1C2`, `#344548` | `#F2F5F5`, `#A9B6B8`, `#2C3A3D` |
| `brand-on-ink` | `#5CC6D0` | `#5CC6D0` |

### Tones for states

A tone is one ramp. Its four variants are built the same way in every hue:

| Variant | Fill | Border | Text | Use |
| --- | --- | --- | --- | --- |
| subtle (the default) | 50 | 200 | 800 | Badge, state panels. These are the `tone-*` tokens. |
| soft | 100 | none | 800 | Dense rows where borders add noise. |
| outline | `surface` | 500 | 700 | On tinted or muted grounds. |
| solid | 600 | none | white | One emphasis per view at most. |

In the dark theme: fill 950, border 800, text 300; solid is fill 300 with ink text.

| Tone | Ramp | Means |
| --- | --- | --- |
| `tone-confirm` | teal | confirmed against a source |
| `tone-neutral` | slate | no judgement yet |
| `tone-strong` | slate-100 fill, slate-500 border, ink text | present, stated without colour |
| `tone-gap` | indigo, border 500, dashed | information missing |
| `tone-attention` | honey | worth a closer look; never an alarm |
| `tone-rejected` | brick | a fact that failed verification |

### Risk levels

One hue that darkens as the level rises. A level is a pill with its word; the colour never stands alone.

| Level | Fill | Text |
| --- | --- | --- |
| Бага | `risk-low` `#FBEBCB` | `on-risk-low` `#523C01` |
| Дунд | `risk-medium` `#E5BF6D` | `on-risk-medium` `#0E1516` |
| Өндөр | `risk-high` `#87660C` | `on-risk-high` `#FFFFFF` |
| Маш өндөр | `risk-very-high` `#3C2B02` | `on-risk-very-high` `#FFFFFF` |

### Data colours

`viz-1` `#0B7A85`, `viz-2` `#2E3A74`, `viz-3` `#C89E3A`, `viz-4` `#954E87`, `viz-5` `#BCC6C8`. Use them in order on maps and charts. They differ in lightness as well as hue; `viz-5` is "other" or "no data". Label every series: colour is never the only key.

Rules:

- `brand` is for the logo, the primary button, money-trail segments that have data, and the focus ring. For teal text use `link`: it holds 4.5:1 on every surface, `brand` does not on tints.
- On a `brand` fill use `on-brand`. It is white in the light theme and ink in the dark theme, where `brand` is the lighter `#5CC6D0`.
- Body copy is `text`; secondary copy is `text-muted`. Both hold 4.5:1 on `bg`, `surface` and `surface-muted` in both themes.
- A card is `surface` with a `border` hairline, `radius-xl` and `shadow-card`. `shadow-md` and `shadow-float` are for what sits over the page.
- `ink` is the one dark surface in the light theme: the footer and the headline figure of a page. On it use `on-ink`, `on-ink-muted` and `brand-on-ink`. One ink block per view.
- Reach state colours through the state tokens and the Badge component. Do not pick a ramp step directly for a state.
- The risk levels never use `brick`, and `plum` never marks a state.
- The app ships the light theme only; the dark values are kept for the logo grounds and a later dark theme.

## States

Every state is an icon plus a label plus a colour. Colour alone never carries a state.

| Set | State | Label | Icon | Tokens | Look |
| --- | --- | --- | --- | --- | --- |
| Verification | `VERIFIED` | Баталгаажсан | `circle-check` | `verified-bg` `verified-border` `verified-text` | teal, solid |
| Verification | `UNVERIFIED` | Баталгаажаагүй | `circle-dashed` | `unverified-bg` `unverified-border` `unverified-text` | grey, solid |
| Verification | `REJECTED` | Няцаагдсан | `circle-x` | `rejected-bg` `rejected-border` `rejected-text` | brick, solid |
| Signal status | `FIRED` | Илэрсэн | `circle-dot` | `fired-bg` `fired-border` `fired-text` | grey, solid, dark text |
| Signal status | `NOT_FIRED` | Илрээгүй | `circle` | `not-fired-bg` `not-fired-border` `not-fired-text` | grey, solid |
| Signal status | `NOT_COMPUTABLE` | Тооцох боломжгүй | `circle-help` | `not-computable-bg` `not-computable-border` `not-computable-text` | indigo, dashed |
| Signal category | `ATTENTION` | Анхаарах | `info` | `attention-bg` `attention-border` `attention-text` | honey, solid |
| Signal category | `DATA_GAP` | Мэдээлэл дутуу | `file-question` | `data-gap-bg` `data-gap-border` `data-gap-text` | indigo, dashed |
| Search status | `FOUND` | Олдсон | `search-check` | `found-bg` `found-border` `found-text` | teal, solid |
| Search status | `SEARCHED_NOT_FOUND` | Хайсан, олдоогүй | `search-x` | `searched-not-found-bg` `searched-not-found-border` `searched-not-found-text` | indigo, dashed |
| Search status | `NOT_SEARCHED` | Хайгаагүй | `search-slash` | `not-searched-bg` `not-searched-border` `not-searched-text` | no fill, dotted |

- `ATTENTION` is honey with the `info` icon. Never red, never orange, never a triangle or an exclamation mark: it is not an alarm and not a verdict.
- `DATA_GAP`, `NOT_COMPUTABLE` and `SEARCHED_NOT_FOUND` share the indigo gap tone and a dashed border. They say "information missing", not "problem".
- `NOT_SEARCHED` is the quietest: dotted border, no fill.
- `FIRED` has no hue of its own. The category beside it (`ATTENTION` or `DATA_GAP`) carries the colour.
- `REJECTED` is the only brick. It marks a fact that failed verification, never a person or a supplier.

## Type

- One family: Manrope, weights 400, 500, 600 and 700. It has ө, ү and ₮.
- Headings `h1` 28/34 (32/40 from 640px), `h2` 22/28, `h3` 18/24, `h4` 16/22. Text `lead` 18/28, `body` 16/24, `small` 14/20, `meta` 13/18, `caption` 12/16, `micro` 11/16. Control labels `control` 15/20. Amounts `amount-xl` 36/42, `amount-lg` 24/30, `amount` 16/24, `amount-sm` 14/20. `display` 40/46, `display-lg` 48/56 and `display-xl` 64/68 are for the heading of a landing page; `display-xl` is the home hero from 1280px.
- Use a step of the scale, never a size of your own. `lead` is the introduction under a page heading; `meta` is a secondary fact under a value (a register number, a retrieved date).
- Every amount carries `font-variant-numeric: tabular-nums` and never wraps.
- Body copy is never below 16px on phones. Nothing is below 12px except `micro`, which is for keycaps, counts inside a map tile and overline labels: never a sentence.

## Layout

- Mobile first: design at 375px, then widen at `screen-sm` 640px, `screen-md` 768px, `screen-lg` 1024px.
- Page gutter is `space-4` on phones and `space-6` from 640px. Content is at most 1280px wide; running text keeps a measure of about 65 characters.
- A card is the `card()` class (`components/card.ts`): `surface`, `border`, `radius-xl`, `shadow-card`. Only its padding varies: `lg` 16px and 24px from 640px (the default), `md` 16/20 for a panel beside others, `sm` 16 for a toolbar, `tile` for a one-line fact, `none` where a table or an image runs to the edge.
- Running text is `max-w-prose` (65ch); `max-w-prose-wide` (75ch) beside figures.
- Use only `space-1` to `space-12`. Radius: `radius-sm` markers, `radius-md` badges and inputs, `radius-lg` buttons and icon tiles, `radius-xl` cards and the segmented control, `radius-full` filter chips and the risk-level pill only.
- Anything tappable is at least `tap-min` (44px) high and wide.
- Focus is a solid 2px `focus` ring, 2px away from the element, on every interactive element. Never remove it.
- A switch between two to four views of the same thing is the segmented control (`components/segmented-control.tsx`): one `surface-muted` track, the chosen item a `surface` thumb with `shadow-card` and `text` in semibold. It is `Tabs` with `segmented` when each choice has a panel.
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
- No emoji, no illustration. One photograph: the home hero (`src/assets/home/`), a view of the place the data is about, credited under it, with no text set on it except in a solid card. Article covers come from the CMS.
