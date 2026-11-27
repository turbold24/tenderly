# CSS custom properties

Every token of the original handoff, light and dark. The app's own additions (ink, card and float shadows, motion, layers) are at the end of `tokens.css` and listed in `assumptions.md`. Paste into `app/globals.css`. Themes switch on `data-theme` on `<html>`; with no attribute the light values apply.

```css
:root,
[data-theme="light"] {
  --brand: #0B7A85;
  --brand-hover: #036169;
  --on-brand: #FFFFFF;
  --brand-soft: #D8F3F6;
  --brand-border: #B1E6EC;
  --link: #036169;
  --bg: #F4F6F6;
  --surface: #FFFFFF;
  --surface-muted: #E8EEEF;
  --text: #0E1516;
  --text-muted: #4A5759;
  --border: #DCE3E4;
  --border-strong: #7C898B;
  --focus: var(--brand);
  --tone-confirm-bg: #EEF9FB;
  --tone-confirm-border: #B1E6EC;
  --tone-confirm-text: #00494F;
  --tone-neutral-bg: #F5F7F8;
  --tone-neutral-border: #D4DDDD;
  --tone-neutral-text: #324345;
  --tone-strong-bg: #E8EEEF;
  --tone-strong-border: #7C898B;
  --tone-strong-text: #0E1516;
  --tone-gap-bg: #F4F7FE;
  --tone-gap-border: #6D80CE;
  --tone-gap-text: #2E3A74;
  --tone-attention-bg: #FDF6E8;
  --tone-attention-border: #F3D79E;
  --tone-attention-text: #523C01;
  --tone-rejected-bg: #FFF4F2;
  --tone-rejected-border: #FDCEC6;
  --tone-rejected-text: #702016;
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
  --tone-confirm-bg: #001F23;
  --tone-confirm-border: #00494F;
  --tone-confirm-text: #7ED4DE;
  --tone-neutral-bg: #0F1D1F;
  --tone-neutral-border: #324345;
  --tone-neutral-text: #BCC6C8;
  --tone-strong-bg: #27363A;
  --tone-strong-border: #6F8083;
  --tone-strong-text: #F2F5F5;
  --tone-gap-bg: #111736;
  --tone-gap-border: #6D80CE;
  --tone-gap-text: #B3C2F6;
  --tone-attention-bg: #241900;
  --tone-attention-border: #523C01;
  --tone-attention-text: #E5BF6D;
  --tone-rejected-bg: #330B07;
  --tone-rejected-border: #702016;
  --tone-rejected-text: #F6B0A4;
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
  /* v2: risk levels, data colours and the six ramps. The same in both themes. */
  --risk-low: #FBEBCB;
  --on-risk-low: #523C01;
  --risk-medium: #E5BF6D;
  --on-risk-medium: #0E1516;
  --risk-high: #87660C;
  --on-risk-high: #FFFFFF;
  --risk-very-high: #3C2B02;
  --on-risk-very-high: #FFFFFF;
  --viz-1: #0B7A85;
  --viz-2: #2E3A74;
  --viz-3: #C89E3A;
  --viz-4: #954E87;
  --viz-5: #BCC6C8;
  --teal-50: #EEF9FB;
  --teal-100: #D8F3F6;
  --teal-200: #B1E6EC;
  --teal-300: #7ED4DE;
  --teal-400: #48B7C2;
  --teal-500: #1D97A3;
  --teal-600: #0B7A85;
  --teal-700: #036169;
  --teal-800: #00494F;
  --teal-900: #00353A;
  --teal-950: #001F23;
  --slate-50: #F5F7F8;
  --slate-100: #E8EEEF;
  --slate-200: #D4DDDD;
  --slate-300: #BCC6C8;
  --slate-400: #9BA7A9;
  --slate-500: #7C898B;
  --slate-600: #606F71;
  --slate-700: #49595B;
  --slate-800: #324345;
  --slate-900: #1F3134;
  --slate-950: #0F1D1F;
  --honey-50: #FDF6E8;
  --honey-100: #FBEBCB;
  --honey-200: #F3D79E;
  --honey-300: #E5BF6D;
  --honey-400: #C89E3A;
  --honey-500: #A77F19;
  --honey-600: #87660C;
  --honey-700: #6C5005;
  --honey-800: #523C01;
  --honey-900: #3C2B02;
  --honey-950: #241900;
  --indigo-50: #F4F7FE;
  --indigo-100: #E6ECFF;
  --indigo-200: #CFDAFD;
  --indigo-300: #B3C2F6;
  --indigo-400: #8FA1E4;
  --indigo-500: #6D80CE;
  --indigo-600: #5365B3;
  --indigo-700: #404F94;
  --indigo-800: #2E3A74;
  --indigo-900: #202955;
  --indigo-950: #111736;
  --brick-50: #FFF4F2;
  --brick-100: #FEE7E3;
  --brick-200: #FDCEC6;
  --brick-300: #F6B0A4;
  --brick-400: #E68677;
  --brick-500: #D15D4D;
  --brick-600: #B43F30;
  --brick-700: #932C21;
  --brick-800: #702016;
  --brick-900: #521710;
  --brick-950: #330B07;
  --plum-50: #FCF4FA;
  --plum-100: #FAE6F4;
  --plum-200: #F1CFE8;
  --plum-300: #E3B2D8;
  --plum-400: #CC8DBE;
  --plum-500: #B269A3;
  --plum-600: #954E87;
  --plum-700: #793B6D;
  --plum-800: #5D2953;
  --plum-900: #441D3D;
  --plum-950: #2A0F25;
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
