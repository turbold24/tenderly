# SignalCard

One signal: its category and status, what was observed, what it rests on, and the sources.

**Use** in the signals list of a project.

**Provide** the status, the category (when fired), a one-sentence message, an optional detail, whether it rests on unverified data, and the sources.

**Do**
- Lead with the badges, category first.
- Write the message as an observation from the documents: "3 үнийн саналаас 2 нь хасагдаж, нэг санал үлдсэн."
- Add the marker "Эх баримттай тулгаж шалгаагүй өгөгдөлд тулгуурласан" whenever any input is unverified.
- Give a NOT_COMPUTABLE card a dashed border and say which information is missing.

**Don't**
- Don't state a conclusion, a cause or a responsible party.
- Don't use red, orange or warning icons.
- Don't show a fired signal without a source or without saying where the search was made.

**Accessibility**
- `<article>`; the badges are a list.
- The marker is text with a decorative icon.
- Source links follow SourceList rules.
