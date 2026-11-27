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
  --font-sans: var(--font-manrope), system-ui, sans-serif;
  --shadow-sm: var(--shadow-sm);
  --shadow-md: var(--shadow-md);
}

@theme {
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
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
