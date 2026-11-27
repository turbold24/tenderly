# Contrast

Every text and background pair the components paint, with its WCAG 2 contrast ratio in both themes. Text needs 4.5:1 (AA). Rings, control borders and rails that carry meaning need 3:1. All pairs below pass.

| Use | Pair | Light | Ratio | Dark | Ratio | Needs |
| --- | --- | --- | --- | --- | --- | --- |
| Body text on page | `text` on `bg` | `#0E1516` on `#F4F6F6` | 17.02:1 | `#F2F5F5` on `#0E1516` | 16.84:1 | 4.5:1 |
| Body text on card | `text` on `surface` | `#0E1516` on `#FFFFFF` | 18.46:1 | `#F2F5F5` on `#162022` | 15.16:1 | 4.5:1 |
| Body text on muted surface | `text` on `surface-muted` | `#0E1516` on `#E8EEEF` | 15.74:1 | `#F2F5F5` on `#1E2A2D` | 13.45:1 | 4.5:1 |
| Body text on brand tint | `text` on `brand-soft` | `#0E1516` on `#D8F3F6` | 15.89:1 | `#F2F5F5` on `#0F2F33` | 12.99:1 | 4.5:1 |
| Muted text on page | `text-muted` on `bg` | `#4A5759` on `#F4F6F6` | 6.92:1 | `#A9B6B8` on `#0E1516` | 8.85:1 | 4.5:1 |
| Muted text on card | `text-muted` on `surface` | `#4A5759` on `#FFFFFF` | 7.50:1 | `#A9B6B8` on `#162022` | 7.97:1 | 4.5:1 |
| Muted text on muted surface | `text-muted` on `surface-muted` | `#4A5759` on `#E8EEEF` | 6.40:1 | `#A9B6B8` on `#1E2A2D` | 7.07:1 | 4.5:1 |
| Link on page | `link` on `bg` | `#036169` on `#F4F6F6` | 6.64:1 | `#5CC6D0` on `#0E1516` | 9.18:1 | 4.5:1 |
| Link on card | `link` on `surface` | `#036169` on `#FFFFFF` | 7.20:1 | `#5CC6D0` on `#162022` | 8.26:1 | 4.5:1 |
| Link on muted surface | `link` on `surface-muted` | `#036169` on `#E8EEEF` | 6.14:1 | `#5CC6D0` on `#1E2A2D` | 7.33:1 | 4.5:1 |
| Link on brand tint | `link` on `brand-soft` | `#036169` on `#D8F3F6` | 6.19:1 | `#5CC6D0` on `#0F2F33` | 7.08:1 | 4.5:1 |
| Primary button label | `on-brand` on `brand` | `#FFFFFF` on `#0B7A85` | 5.08:1 | `#0E1516` on `#5CC6D0` | 9.18:1 | 4.5:1 |
| Primary button label, hover | `on-brand` on `brand-hover` | `#FFFFFF` on `#036169` | 7.20:1 | `#0E1516` on `#86D8E0` | 11.35:1 | 4.5:1 |
| Focus ring, brand segment on page (non-text) | `brand` on `bg` | `#0B7A85` on `#F4F6F6` | 4.68:1 | `#5CC6D0` on `#0E1516` | 9.18:1 | 3:1 |
| Focus ring, brand segment on card (non-text) | `brand` on `surface` | `#0B7A85` on `#FFFFFF` | 5.08:1 | `#5CC6D0` on `#162022` | 8.26:1 | 3:1 |
| Control border on page (non-text) | `border-strong` on `bg` | `#7C898B` on `#F4F6F6` | 3.33:1 | `#6F8083` on `#0E1516` | 4.48:1 | 3:1 |
| Control border on card (non-text) | `border-strong` on `surface` | `#7C898B` on `#FFFFFF` | 3.62:1 | `#6F8083` on `#162022` | 4.03:1 | 3:1 |
| Dashed gap rail on page (non-text) | `tone-gap-border` on `bg` | `#6D80CE` on `#F4F6F6` | 3.44:1 | `#6D80CE` on `#0E1516` | 4.95:1 | 3:1 |
| Dashed gap rail on card (non-text) | `tone-gap-border` on `surface` | `#6D80CE` on `#FFFFFF` | 3.73:1 | `#6D80CE` on `#162022` | 4.45:1 | 3:1 |
| VERIFIED badge text | `verified-text` on `verified-bg` | `#00494F` on `#EEF9FB` | 9.48:1 | `#7ED4DE` on `#001F23` | 10.13:1 | 4.5:1 |
| UNVERIFIED badge text | `unverified-text` on `unverified-bg` | `#324345` on `#F5F7F8` | 9.65:1 | `#BCC6C8` on `#0F1D1F` | 9.91:1 | 4.5:1 |
| REJECTED badge text | `rejected-text` on `rejected-bg` | `#702016` on `#FFF4F2` | 10.21:1 | `#F6B0A4` on `#330B07` | 9.79:1 | 4.5:1 |
| FIRED badge text | `fired-text` on `fired-bg` | `#0E1516` on `#E8EEEF` | 15.74:1 | `#F2F5F5` on `#27363A` | 11.44:1 | 4.5:1 |
| NOT_FIRED badge text | `not-fired-text` on `not-fired-bg` | `#324345` on `#F5F7F8` | 9.65:1 | `#BCC6C8` on `#0F1D1F` | 9.91:1 | 4.5:1 |
| NOT_COMPUTABLE badge text | `not-computable-text` on `not-computable-bg` | `#2E3A74` on `#F4F7FE` | 9.92:1 | `#B3C2F6` on `#111736` | 9.97:1 | 4.5:1 |
| ATTENTION badge text | `attention-text` on `attention-bg` | `#523C01` on `#FDF6E8` | 9.74:1 | `#E5BF6D` on `#241900` | 9.89:1 | 4.5:1 |
| DATA_GAP badge text | `data-gap-text` on `data-gap-bg` | `#2E3A74` on `#F4F7FE` | 9.92:1 | `#B3C2F6` on `#111736` | 9.97:1 | 4.5:1 |
| FOUND badge text | `found-text` on `found-bg` | `#00494F` on `#EEF9FB` | 9.48:1 | `#7ED4DE` on `#001F23` | 10.13:1 | 4.5:1 |
| SEARCHED_NOT_FOUND badge text | `searched-not-found-text` on `searched-not-found-bg` | `#2E3A74` on `#F4F7FE` | 9.92:1 | `#B3C2F6` on `#111736` | 9.97:1 | 4.5:1 |
| NOT_SEARCHED badge text | `not-searched-text` on `not-searched-bg` | `#4A5759` on `#FFFFFF` | 7.50:1 | `#A9B6B8` on `#162022` | 7.97:1 | 4.5:1 |
| Stepper status "Олдсон" on page | `found-text` on `bg` | `#00494F` on `#F4F6F6` | 9.37:1 | `#7ED4DE` on `#0E1516` | 10.87:1 | 4.5:1 |
| Stepper status "Олдсон" on card | `found-text` on `surface` | `#00494F` on `#FFFFFF` | 10.16:1 | `#7ED4DE` on `#162022` | 9.78:1 | 4.5:1 |
| Stepper status "Хайсан, олдоогүй" on page | `searched-not-found-text` on `bg` | `#2E3A74` on `#F4F6F6` | 9.81:1 | `#B3C2F6` on `#0E1516` | 10.52:1 | 4.5:1 |
| Stepper status "Хайсан, олдоогүй" on card | `searched-not-found-text` on `surface` | `#2E3A74` on `#FFFFFF` | 10.64:1 | `#B3C2F6` on `#162022` | 9.47:1 | 4.5:1 |
| Empty-state icon on muted surface | `searched-not-found-text` on `surface-muted` | `#2E3A74` on `#E8EEEF` | 9.07:1 | `#B3C2F6` on `#1E2A2D` | 8.40:1 | 4.5:1 |
| Text on ink | `on-ink` on `ink` | `#F2F5F5` on `#13262A` | 14.31:1 | `#F2F5F5` on `#162022` | 15.16:1 | 4.5:1 |
| Secondary text on ink | `on-ink-muted` on `ink` | `#BAC1C2` on `#13262A` | 8.59:1 | `#A9B6B8` on `#162022` | 7.97:1 | 4.5:1 |
| Brand mark on ink (non-text) | `brand-on-ink` on `ink` | `#5CC6D0` on `#13262A` | 7.80:1 | `#5CC6D0` on `#162022` | 8.26:1 | 3:1 |
| Risk pill Бага | `on-risk-low` on `risk-low` | `#523C01` on `#FBEBCB` | 8.90:1 | `#523C01` on `#FBEBCB` | 8.90:1 | 4.5:1 |
| Risk pill Дунд | `on-risk-medium` on `risk-medium` | `#0E1516` on `#E5BF6D` | 10.55:1 | `#0E1516` on `#E5BF6D` | 10.55:1 | 4.5:1 |
| Risk pill Өндөр | `on-risk-high` on `risk-high` | `#FFFFFF` on `#87660C` | 5.34:1 | `#FFFFFF` on `#87660C` | 5.34:1 | 4.5:1 |
| Risk pill Маш өндөр | `on-risk-very-high` on `risk-very-high` | `#FFFFFF` on `#3C2B02` | 13.65:1 | `#FFFFFF` on `#3C2B02` | 13.65:1 | 4.5:1 |

Not text, so not in the table: `border` and the tone borders other than the gap rail are decorative hairlines; no state depends on them. Disabled controls are exempt from contrast rules and stay legible at `text-muted` on `surface-muted`.
