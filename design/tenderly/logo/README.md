# Logo

The logo is the wordmark alone: "Tenderly" in Manrope ExtraBold (outlined, letter-spacing -0.01em) with a full stop in the brand colour. There is no symbol.

| File | Use |
| --- | --- |
| `tenderly-wordmark.svg` | name `#0E1516`, full stop `#0B7A85`, on light surfaces |
| `tenderly-wordmark-on-dark.svg` | name `#F2F5F5`, full stop `#5CC6D0`, on dark surfaces |
| `tenderly-wordmark-tagline.svg` | the wordmark with the tagline under it (Manrope Medium, `#4A5759`), on light surfaces |
| `tenderly-wordmark-tagline-on-dark.svg` | the same on dark surfaces (tagline `#A9B6B8`) |
| `tenderly-monogram.svg`, `tenderly-monogram-on-dark.svg` | the "T." monogram on a 32 grid, for app icons and avatars |
| `icon.svg` | the monogram as the site icon; it switches to the on-dark colours with `prefers-color-scheme`. Copy it to `app/icon.svg` |

In the app, inline the wordmark once as a `Logo` component: the first path is the name (`fill: var(--text)`), the second is the full stop (`fill: var(--brand)`). One SVG then serves both themes. Its viewBox is `-1 -1.6 174.72 41`; in the header it is 26px high, in the footer 20px.

- Clear space: half the cap height on every side. Smallest wordmark: 16px high. Smallest monogram: 16px.
- The full stop is the only coloured part. Do not colour a letter, recolour the stop, outline, rotate or add effects.
- Do not retype the name in live text: it is outlined artwork.
- Browsers that ignore the media query in `icon.svg` show the light colours.
