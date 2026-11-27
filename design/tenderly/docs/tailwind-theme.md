# Tailwind theme

The utilities read the CSS custom properties, so light and dark need no `dark:` variants for colour. Two forms follow: Tailwind v4 (CSS `@theme`) and Tailwind v3 (`tailwind.config.ts`). Use the one that matches the project.

Naming: the `text` token becomes `fg` and the `border` token becomes `line`, so classes read `text-fg`, `text-fg-muted`, `border-line`, `bg-surface`, `bg-verified-bg`, `text-verified-text`, `border-verified-border`.

The blocks below are the original handoff. What the app has added since (the ink colours, `shadow-card` and `shadow-float`, `radius-xl`, the extra type steps, the easings) is in `tailwind-v4.css` under "Added by the app" and listed in `assumptions.md`.

Spacing needs no extension: `space-1` to `space-12` equal Tailwind's default keys (`p-4` is 16px, `gap-6` is 24px). The breakpoints equal Tailwind's default `sm`, `md` and `lg`.

## Tailwind v4

```css
/* app/globals.css: this block first (@import must lead the file), then the custom properties */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@theme inline {
  --color-brand: var(--brand);
  --color-brand-hover: var(--brand-hover);
  --color-on-brand: var(--on-brand);
  --color-brand-soft: var(--brand-soft);
  --color-brand-border: var(--brand-border);
  --color-link: var(--link);
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-surface-muted: var(--surface-muted);
  --color-fg: var(--text);
  --color-fg-muted: var(--text-muted);
  --color-line: var(--border);
  --color-line-strong: var(--border-strong);
  --color-focus: var(--focus);
  --color-verified-bg: var(--verified-bg);
  --color-verified-border: var(--verified-border);
  --color-verified-text: var(--verified-text);
  --color-unverified-bg: var(--unverified-bg);
  --color-unverified-border: var(--unverified-border);
  --color-unverified-text: var(--unverified-text);
  --color-rejected-bg: var(--rejected-bg);
  --color-rejected-border: var(--rejected-border);
  --color-rejected-text: var(--rejected-text);
  --color-fired-bg: var(--fired-bg);
  --color-fired-border: var(--fired-border);
  --color-fired-text: var(--fired-text);
  --color-not-fired-bg: var(--not-fired-bg);
  --color-not-fired-border: var(--not-fired-border);
  --color-not-fired-text: var(--not-fired-text);
  --color-not-computable-bg: var(--not-computable-bg);
  --color-not-computable-border: var(--not-computable-border);
  --color-not-computable-text: var(--not-computable-text);
  --color-attention-bg: var(--attention-bg);
  --color-attention-border: var(--attention-border);
  --color-attention-text: var(--attention-text);
  --color-data-gap-bg: var(--data-gap-bg);
  --color-data-gap-border: var(--data-gap-border);
  --color-data-gap-text: var(--data-gap-text);
  --color-found-bg: var(--found-bg);
  --color-found-border: var(--found-border);
  --color-found-text: var(--found-text);
  --color-searched-not-found-bg: var(--searched-not-found-bg);
  --color-searched-not-found-border: var(--searched-not-found-border);
  --color-searched-not-found-text: var(--searched-not-found-text);
  --color-not-searched-bg: var(--not-searched-bg);
  --color-not-searched-border: var(--not-searched-border);
  --color-not-searched-text: var(--not-searched-text);
  --color-risk-low: var(--risk-low);
  --color-on-risk-low: var(--on-risk-low);
  --color-risk-medium: var(--risk-medium);
  --color-on-risk-medium: var(--on-risk-medium);
  --color-risk-high: var(--risk-high);
  --color-on-risk-high: var(--on-risk-high);
  --color-risk-very-high: var(--risk-very-high);
  --color-on-risk-very-high: var(--on-risk-very-high);
  --color-viz-1: var(--viz-1);
  --color-viz-2: var(--viz-2);
  --color-viz-3: var(--viz-3);
  --color-viz-4: var(--viz-4);
  --color-viz-5: var(--viz-5);
  --font-sans: var(--font-manrope), system-ui, sans-serif;
  --shadow-sm: var(--shadow-sm);
  --shadow-md: var(--shadow-md);
}

@theme {
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  /* v2 ramps. They replace Tailwind's own teal, slate and indigo. */
  --color-teal-50: #EEF9FB;
  --color-teal-100: #D8F3F6;
  --color-teal-200: #B1E6EC;
  --color-teal-300: #7ED4DE;
  --color-teal-400: #48B7C2;
  --color-teal-500: #1D97A3;
  --color-teal-600: #0B7A85;
  --color-teal-700: #036169;
  --color-teal-800: #00494F;
  --color-teal-900: #00353A;
  --color-teal-950: #001F23;
  --color-slate-50: #F5F7F8;
  --color-slate-100: #E8EEEF;
  --color-slate-200: #D4DDDD;
  --color-slate-300: #BCC6C8;
  --color-slate-400: #9BA7A9;
  --color-slate-500: #7C898B;
  --color-slate-600: #606F71;
  --color-slate-700: #49595B;
  --color-slate-800: #324345;
  --color-slate-900: #1F3134;
  --color-slate-950: #0F1D1F;
  --color-honey-50: #FDF6E8;
  --color-honey-100: #FBEBCB;
  --color-honey-200: #F3D79E;
  --color-honey-300: #E5BF6D;
  --color-honey-400: #C89E3A;
  --color-honey-500: #A77F19;
  --color-honey-600: #87660C;
  --color-honey-700: #6C5005;
  --color-honey-800: #523C01;
  --color-honey-900: #3C2B02;
  --color-honey-950: #241900;
  --color-indigo-50: #F4F7FE;
  --color-indigo-100: #E6ECFF;
  --color-indigo-200: #CFDAFD;
  --color-indigo-300: #B3C2F6;
  --color-indigo-400: #8FA1E4;
  --color-indigo-500: #6D80CE;
  --color-indigo-600: #5365B3;
  --color-indigo-700: #404F94;
  --color-indigo-800: #2E3A74;
  --color-indigo-900: #202955;
  --color-indigo-950: #111736;
  --color-brick-50: #FFF4F2;
  --color-brick-100: #FEE7E3;
  --color-brick-200: #FDCEC6;
  --color-brick-300: #F6B0A4;
  --color-brick-400: #E68677;
  --color-brick-500: #D15D4D;
  --color-brick-600: #B43F30;
  --color-brick-700: #932C21;
  --color-brick-800: #702016;
  --color-brick-900: #521710;
  --color-brick-950: #330B07;
  --color-plum-50: #FCF4FA;
  --color-plum-100: #FAE6F4;
  --color-plum-200: #F1CFE8;
  --color-plum-300: #E3B2D8;
  --color-plum-400: #CC8DBE;
  --color-plum-500: #B269A3;
  --color-plum-600: #954E87;
  --color-plum-700: #793B6D;
  --color-plum-800: #5D2953;
  --color-plum-900: #441D3D;
  --color-plum-950: #2A0F25;
  --text-h1: 28px;
  --text-h1--line-height: 34px;
  --text-h1--font-weight: 700;
  --text-h1--letter-spacing: -0.01em;
  --text-h2: 22px;
  --text-h2--line-height: 28px;
  --text-h2--font-weight: 700;
  --text-h3: 18px;
  --text-h3--line-height: 24px;
  --text-h3--font-weight: 600;
  --text-h4: 16px;
  --text-h4--line-height: 22px;
  --text-h4--font-weight: 600;
  --text-body: 16px;
  --text-body--line-height: 24px;
  --text-body--font-weight: 400;
  --text-small: 14px;
  --text-small--line-height: 20px;
  --text-small--font-weight: 400;
  --text-caption: 12px;
  --text-caption--line-height: 16px;
  --text-caption--font-weight: 600;
  --text-caption--letter-spacing: 0.01em;
  --text-amount-lg: 24px;
  --text-amount-lg--line-height: 30px;
  --text-amount-lg--font-weight: 700;
  --text-amount-lg--letter-spacing: -0.01em;
  --text-amount: 16px;
  --text-amount--line-height: 24px;
  --text-amount--font-weight: 600;
  --text-amount-sm: 14px;
  --text-amount-sm--line-height: 20px;
  --text-amount-sm--font-weight: 600;
  --container-page: 1280px;
}
```

The two `--shadow` lines make `shadow-sm` and `shadow-md` read the tokens, which the custom properties set per theme; without them Tailwind uses its own default shadows. Keep the custom properties outside `@layer` so they win over Tailwind's theme layer. Minimum tap target: `min-h-11 min-w-11` (44px).

## Tailwind v3

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss'

const state = (name: string) => ({
  bg: `var(--${name}-bg)`,
  border: `var(--${name}-border)`,
  text: `var(--${name}-text)`,
})

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: 'var(--brand)', hover: 'var(--brand-hover)', soft: 'var(--brand-soft)', border: 'var(--brand-border)' },
        'on-brand': 'var(--on-brand)',
        link: 'var(--link)',
        bg: 'var(--bg)',
        surface: { DEFAULT: 'var(--surface)', muted: 'var(--surface-muted)' },
        fg: { DEFAULT: 'var(--text)', muted: 'var(--text-muted)' },
        line: { DEFAULT: 'var(--border)', strong: 'var(--border-strong)' },
        focus: 'var(--focus)',
        risk: { low: 'var(--risk-low)', medium: 'var(--risk-medium)', high: 'var(--risk-high)', 'very-high': 'var(--risk-very-high)' },
        'on-risk': { low: 'var(--on-risk-low)', medium: 'var(--on-risk-medium)', high: 'var(--on-risk-high)', 'very-high': 'var(--on-risk-very-high)' },
        viz: { 1: 'var(--viz-1)', 2: 'var(--viz-2)', 3: 'var(--viz-3)', 4: 'var(--viz-4)', 5: 'var(--viz-5)' },
        teal: { 50: '#EEF9FB', 100: '#D8F3F6', 200: '#B1E6EC', 300: '#7ED4DE', 400: '#48B7C2', 500: '#1D97A3', 600: '#0B7A85', 700: '#036169', 800: '#00494F', 900: '#00353A', 950: '#001F23' },
        slate: { 50: '#F5F7F8', 100: '#E8EEEF', 200: '#D4DDDD', 300: '#BCC6C8', 400: '#9BA7A9', 500: '#7C898B', 600: '#606F71', 700: '#49595B', 800: '#324345', 900: '#1F3134', 950: '#0F1D1F' },
        honey: { 50: '#FDF6E8', 100: '#FBEBCB', 200: '#F3D79E', 300: '#E5BF6D', 400: '#C89E3A', 500: '#A77F19', 600: '#87660C', 700: '#6C5005', 800: '#523C01', 900: '#3C2B02', 950: '#241900' },
        indigo: { 50: '#F4F7FE', 100: '#E6ECFF', 200: '#CFDAFD', 300: '#B3C2F6', 400: '#8FA1E4', 500: '#6D80CE', 600: '#5365B3', 700: '#404F94', 800: '#2E3A74', 900: '#202955', 950: '#111736' },
        brick: { 50: '#FFF4F2', 100: '#FEE7E3', 200: '#FDCEC6', 300: '#F6B0A4', 400: '#E68677', 500: '#D15D4D', 600: '#B43F30', 700: '#932C21', 800: '#702016', 900: '#521710', 950: '#330B07' },
        plum: { 50: '#FCF4FA', 100: '#FAE6F4', 200: '#F1CFE8', 300: '#E3B2D8', 400: '#CC8DBE', 500: '#B269A3', 600: '#954E87', 700: '#793B6D', 800: '#5D2953', 900: '#441D3D', 950: '#2A0F25' },
        'verified': state('verified'),
        'unverified': state('unverified'),
        'rejected': state('rejected'),
        'fired': state('fired'),
        'not-fired': state('not-fired'),
        'not-computable': state('not-computable'),
        'attention': state('attention'),
        'data-gap': state('data-gap'),
        'found': state('found'),
        'searched-not-found': state('searched-not-found'),
        'not-searched': state('not-searched'),
      },
      fontFamily: { sans: ['var(--font-manrope)', 'system-ui', 'sans-serif'] },
      fontSize: {
        'h1': ['28px', { lineHeight: '34px', fontWeight: '700', letterSpacing: '-0.01em' }],
        'h2': ['22px', { lineHeight: '28px', fontWeight: '700' }],
        'h3': ['18px', { lineHeight: '24px', fontWeight: '600' }],
        'h4': ['16px', { lineHeight: '22px', fontWeight: '600' }],
        'body': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'small': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'caption': ['12px', { lineHeight: '16px', fontWeight: '600', letterSpacing: '0.01em' }],
        'amount-lg': ['24px', { lineHeight: '30px', fontWeight: '700', letterSpacing: '-0.01em' }],
        'amount': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'amount-sm': ['14px', { lineHeight: '20px', fontWeight: '600' }],
      },
      borderRadius: { sm: '4px', md: '8px', lg: '12px' },
      boxShadow: { sm: 'var(--shadow-sm)', md: 'var(--shadow-md)' },
      maxWidth: { page: '1280px' },
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
    },
  },
} satisfies Config
```

With v3 a state badge reads `bg-verified-bg border-verified-border text-verified-text`.
