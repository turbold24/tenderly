# SiteHeader

The wordmark, the tagline and the main navigation.

**Use** once per page, under NoticeBar.

**Provide** the navigation items and which one is current.

**Do**
- Show the wordmark and "Төсвөөс санхүүжилт хүртэлх мөнгөний мөр" together, left edges aligned.
- Below 640px replace the links with one menu button; from 640px show them inline.
- Mark the current page with weight and an underline, not colour alone.

**Don't**
- Don't retype the wordmark in live text, add a symbol next to it, or colour anything but its full stop.
- Don't hide the tagline on phones: it is 11px there and fits at 375px.

**Accessibility**
- `<header>` containing `<nav aria-label="Үндсэн цэс">`.
- The logo link has `aria-label="Tenderly, нүүр хуудас"`; the SVG inside it is `aria-hidden`.
- The menu button has `aria-label`, `aria-expanded` and `aria-controls`; Escape closes the menu and returns focus to the button.
- Current link: `aria-current="page"`.
- Logo link, menu button and nav links are at least 44px high.
