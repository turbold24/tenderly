# Button

Primary, ink, soft, secondary, ghost and icon buttons.

**Use** primary once per view at most; ink on or beside an `ink` surface; soft for a second action that still belongs to the brand; secondary for everything else; ghost for low-emphasis actions in cards; icon for the menu.

**Provide** a label that starts with a verb, or an `aria-label` for an icon button.

**Do**
- Keep every button at least 44px high.
- Use `on-brand` on the primary fill in both themes.

**Don't**
- Don't use a button for navigation: use Link.
- Don't put two primary buttons side by side.

**Accessibility**
- A real `<button type="button">`.
- Focus: 2px solid `focus` ring, 2px offset. Never removed.
- Disabled buttons use the `disabled` attribute and are skipped by Tab.
- Icon-only buttons need `aria-label`; the icon is `aria-hidden`.
