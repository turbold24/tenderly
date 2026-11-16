# NoticeBar

One line across the top of every page that says the data is not yet verified.

**Use** above SiteHeader on every page while the site is a trial: "Туршилтын хувилбар. Өгөгдөл баталгаажаагүй."

**Provide** the sentence. Keep it to one or two short sentences.

**Do**
- Keep the first sentence bold and the rest regular.
- Use `brand-soft` with `text`: it informs, it does not warn.

**Don't**
- Don't make it dismissible while the data is unverified.
- Don't use the attention or rejected tones here.

**Accessibility**
- An `<aside>` with `aria-label="Сайтын мэдэгдэл"`. Not `role="alert"`: it does not interrupt.
- It comes before the header in the DOM so screen-reader users meet it first.
- Text is `text` on `brand-soft` (16.17:1 light, 12.99:1 dark).
