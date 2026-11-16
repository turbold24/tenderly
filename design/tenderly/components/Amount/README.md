# Amount

A sum of money in tögrög: full, compact, or unknown.

**Use** wherever an amount appears.

**Provide** the number, or nothing when it is unknown.

| Form | Example | Where |
| --- | --- | --- |
| full | `1,060,199,714 ₮` | step cards, tables, signal details |
| compact | `1.06 тэрбум ₮`, `363.9 сая ₮` | list rows only |
| unknown | дүн тодорхойгүй | anywhere a number is missing |

**Do**
- Thousands separators, one space, then ₮.
- Set tabular numerals and right-align amounts in a column.
- In compact form keep the full amount in `title` and in `.td-sr` text.

**Don't**
- Don't let an amount wrap or truncate.
- Don't show `0 ₮`, a dash or an empty cell for an unknown amount.
- Don't colour amounts by size or by state.

**Accessibility**
- Plain text, so it is read as a number. The compact form adds the full amount for screen readers.
- "дүн тодорхойгүй" is `text-muted`: 7.50:1 on `surface` light, 7.97:1 dark.
