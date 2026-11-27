# CSS custom properties

Every token of the original handoff, light and dark. The app's own additions (ink, card and float shadows, motion, layers) are at the end of `tokens.css` and listed in `assumptions.md`. Paste into `app/globals.css`. Themes switch on `data-theme` on `<html>`; with no attribute the light values apply.

```css
:root,
[data-theme="light"] {
  --brand: #0B7A85;
  --brand-hover: #075961;
  --on-brand: #FFFFFF;
  --brand-soft: #E3F3F4;
  --brand-border: #9CCFD4;
  --link: #086069;
  --bg: #F4F6F6;
  --surface: #FFFFFF;
  --surface-muted: #EDF1F1;
  --text: #0E1516;
  --text-muted: #4A5759;
  --border: #DCE3E4;
  --border-strong: #748487;
  --focus: var(--brand);
  --tone-confirm-bg: #E3F3F4;
  --tone-confirm-border: #9CCFD4;
  --tone-confirm-text: #075C65;
  --tone-neutral-bg: #EDF1F1;
  --tone-neutral-border: #C5CFD1;
  --tone-neutral-text: #4A5759;
  --tone-strong-bg: #E1E7E8;
  --tone-strong-border: #748487;
  --tone-strong-text: #0E1516;
  --tone-gap-bg: #EEF1F7;
  --tone-gap-border: #75829D;
  --tone-gap-text: #3D4963;
  --tone-attention-bg: #F7F0DF;
  --tone-attention-border: #D5BE84;
  --tone-attention-text: #6A5210;
  --tone-rejected-bg: #F8ECEA;
  --tone-rejected-border: #DDAFA6;
  --tone-rejected-text: #8A2F22;
  --verified-bg: var(--tone-confirm-bg);
  --verified-border: var(--tone-confirm-border);
  --verified-text: var(--tone-confirm-text);
  --unverified-bg: var(--tone-neutral-bg);
  --unverified-border: var(--tone-neutral-border);
  --unverified-text: var(--tone-neutral-text);
  --rejected-bg: var(--tone-rejected-bg);
  --rejected-border: var(--tone-rejected-border);
  --rejected-text: var(--tone-rejected-text);
  --fired-bg: var(--tone-strong-bg);
  --fired-border: var(--tone-strong-border);
  --fired-text: var(--tone-strong-text);
  --not-fired-bg: var(--tone-neutral-bg);
  --not-fired-border: var(--tone-neutral-border);
  --not-fired-text: var(--tone-neutral-text);
  --not-computable-bg: var(--tone-gap-bg);
  --not-computable-border: var(--tone-gap-border);
  --not-computable-text: var(--tone-gap-text);
  --attention-bg: var(--tone-attention-bg);
  --attention-border: var(--tone-attention-border);
  --attention-text: var(--tone-attention-text);
  --data-gap-bg: var(--tone-gap-bg);
  --data-gap-border: var(--tone-gap-border);
  --data-gap-text: var(--tone-gap-text);
  --found-bg: var(--tone-confirm-bg);
  --found-border: var(--tone-confirm-border);
  --found-text: var(--tone-confirm-text);
  --searched-not-found-bg: var(--tone-gap-bg);
  --searched-not-found-border: var(--tone-gap-border);
  --searched-not-found-text: var(--tone-gap-text);
  --not-searched-bg: var(--surface);
  --not-searched-border: var(--border-strong);
  --not-searched-text: var(--text-muted);
  --shadow-sm: 0 1px 2px rgba(14, 21, 22, 0.08);
  --shadow-md: 0 8px 24px rgba(14, 21, 22, 0.14);
}

[data-theme="dark"] {
  --brand: #5CC6D0;
  --brand-hover: #86D8E0;
  --on-brand: #0E1516;
  --brand-soft: #0F2F33;
  --brand-border: #1F5A61;
  --link: #5CC6D0;
  --bg: #0E1516;
  --surface: #162022;
  --surface-muted: #1E2A2D;
  --text: #F2F5F5;
  --text-muted: #A9B6B8;
  --border: #2C3A3D;
  --border-strong: #6F8083;
  --focus: var(--brand);
  --tone-confirm-bg: #0F2F33;
  --tone-confirm-border: #1F5A61;
  --tone-confirm-text: #7FD3DB;
  --tone-neutral-bg: #1E2A2D;
  --tone-neutral-border: #3A4A4D;
  --tone-neutral-text: #A9B6B8;
  --tone-strong-bg: #27363A;
  --tone-strong-border: #6F8083;
  --tone-strong-text: #F2F5F5;
  --tone-gap-bg: #1C2331;
  --tone-gap-border: #6C7A99;
  --tone-gap-text: #B7C1D8;
  --tone-attention-bg: #2C2613;
  --tone-attention-border: #6B5B25;
  --tone-attention-text: #E3CC86;
  --tone-rejected-bg: #311B18;
  --tone-rejected-border: #70372E;
  --tone-rejected-text: #F1AA9E;
  --verified-bg: var(--tone-confirm-bg);
  --verified-border: var(--tone-confirm-border);
  --verified-text: var(--tone-confirm-text);
  --unverified-bg: var(--tone-neutral-bg);
  --unverified-border: var(--tone-neutral-border);
  --unverified-text: var(--tone-neutral-text);
  --rejected-bg: var(--tone-rejected-bg);
  --rejected-border: var(--tone-rejected-border);
  --rejected-text: var(--tone-rejected-text);
  --fired-bg: var(--tone-strong-bg);
  --fired-border: var(--tone-strong-border);
  --fired-text: var(--tone-strong-text);
  --not-fired-bg: var(--tone-neutral-bg);
  --not-fired-border: var(--tone-neutral-border);
  --not-fired-text: var(--tone-neutral-text);
  --not-computable-bg: var(--tone-gap-bg);
  --not-computable-border: var(--tone-gap-border);
  --not-computable-text: var(--tone-gap-text);
  --attention-bg: var(--tone-attention-bg);
  --attention-border: var(--tone-attention-border);
  --attention-text: var(--tone-attention-text);
  --data-gap-bg: var(--tone-gap-bg);
  --data-gap-border: var(--tone-gap-border);
  --data-gap-text: var(--tone-gap-text);
  --found-bg: var(--tone-confirm-bg);
  --found-border: var(--tone-confirm-border);
  --found-text: var(--tone-confirm-text);
  --searched-not-found-bg: var(--tone-gap-bg);
  --searched-not-found-border: var(--tone-gap-border);
  --searched-not-found-text: var(--tone-gap-text);
  --not-searched-bg: var(--surface);
  --not-searched-border: var(--border-strong);
  --not-searched-text: var(--text-muted);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.5);
  --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.6);
}

:root {
  --font-sans: Manrope, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-full: 9999px;
  --border-width-1: 1px;
  --border-width-2: 2px;
  --screen-sm: 640px;
  --screen-md: 768px;
  --screen-lg: 1024px;
  --tap-min: 44px;
  --container-max: 1280px;
}
```

To follow the operating system when no theme has been chosen, repeat the dark block under a media query:

```css
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    /* the same declarations as [data-theme="dark"] */
  }
}
```

Font loading in Next.js. ₮ sits in the `latin-ext` subset and ө, ү in `cyrillic-ext`, so list all four:

```tsx
// app/layout.tsx
import { Manrope } from 'next/font/google'

const manrope = Manrope({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
})

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={manrope.variable}>
      <body>{children}</body>
    </html>
  )
}
```

Then point the token at it: `--font-sans: var(--font-manrope), system-ui, sans-serif;`

Amounts:

```css
.amount { font-variant-numeric: tabular-nums; white-space: nowrap; }
```
