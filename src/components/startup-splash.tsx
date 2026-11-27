/**
 * The startup animation, once per browser session: an ink bar covers the
 * wordmark, draws back to uncover the name and ends as the full stop. The
 * motion is CSS (.td-splash in globals.css) and it finishes on the logo
 * exactly as drawn. Server component: the overlay is in the first HTML, so
 * the page never shows before it.
 *
 * The inline script runs before the overlay paints. On a later full load in
 * the same session it sets data-splash="off" on <html>, which hides the
 * overlay; on the first it sets "on" (the home page's entrance waits for it)
 * and then "off" once the animation has ended.
 */
import { LOGO_NAME_PATH, LOGO_VIEW_BOX } from "./logo";

/** Bar delay 350 + bar 1050 + hold 250 + fade 240, and a little slack. */
const SPLASH_MS = 1950;

const SCRIPT = `(function(){var d=document.documentElement;try{if(sessionStorage.getItem("td-splash")){d.dataset.splash="off";return}sessionStorage.setItem("td-splash","1")}catch(e){}d.dataset.splash="on";setTimeout(function(){d.dataset.splash="off"},${SPLASH_MS})})();`;

export function StartupSplash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div className="td-splash" aria-hidden="true">
        <svg viewBox={LOGO_VIEW_BOX}>
          <path className="td-splash__name" d={LOGO_NAME_PATH} />
          {/* Covers the whole name; scaled down it is the full stop (167.28 23.36, 5.44 square). */}
          <rect className="td-splash__bar" x="0" y="-1.6" width="172.72" height="41" />
        </svg>
      </div>
    </>
  );
}
