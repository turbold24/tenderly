/**
 * Runs in the browser before hydration. Next calls onRouterTransitionStart at
 * the start of every App Router navigation; the header's progress line
 * (components/nav-progress.tsx) listens for the event sent from here.
 */
// The same name as in components/nav-progress.tsx. Kept as a literal in both: this file is bundled apart from the app.
const NAV_START_EVENT = "td:nav-start";

export function onRouterTransitionStart(url: string) {
  try {
    // A link to the page already open, or only to an anchor on it, loads nothing.
    const to = new URL(url, window.location.href);
    if (to.pathname === window.location.pathname && to.search === window.location.search) return;
    window.dispatchEvent(new Event(NAV_START_EVENT));
  } catch {
    // The line is decoration: never let it break a navigation.
  }
}
