# Tenderly design handoff

Everything needed to implement the Tenderly logo and design system in the app. If you are a coding agent, start with `PROMPT.md`.

| Path | What it is |
| --- | --- |
| `PROMPT.md` | the task: what to build, the rules, how to verify |
| `BRAND.md` | the brand book: voice, colour, states, type, layout, logo, icons |
| `tokens.css` | every token as CSS custom properties, light and dark, ready for the global stylesheet |
| `tailwind-v4.css` | Tailwind v4 theme (`@theme`) bound to the tokens |
| `tailwind-v3.config.txt` | the same for Tailwind v3 (`tailwind.config.ts`); `.txt` so the app's typecheck ignores it |
| `states.json` | the eleven states: enum, token, Mongolian label, icon, border style |
| `components.css` | reference CSS for all components, class prefix `td-` |
| `components/<Name>/README.md` | usage, do and don't, accessibility |
| `components/<Name>/reference.html` | the component in light and dark, at 375px and desktop; opens in a browser |
| `screenshots/<Name>.png` | the reference pages rendered, 960px wide |
| `logo/` | the wordmark, the tagline lockup, the monogram, the site icon |
| `docs/` | CSS variables and Tailwind notes, contrast ratios, icons, assumptions |
| `reference/` | fonts and type classes for the reference pages only; the app does not use them |

Both Tailwind files were compiled with Tailwind 4.1.11 and 3.4.17 together with `tokens.css`; the utilities resolve to the tokens.

The sample content in the references (project name, amounts, bid counts, report date) is example data. Bracketed text such as `[Нийлүүлэгч 1]` is a placeholder, and the stepper states shown are demonstrations, not facts.
