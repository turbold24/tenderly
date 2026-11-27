/**
 * The startup animation, once per browser session: the wordmark starts as a
 * dashed outline (the look of "information missing"), a scan line fills it
 * solid, and the full stop is stamped in. The motion is CSS (.td-splash in
 * globals.css) and it finishes on the logo exactly as drawn. Server
 * component: the overlay is in the first HTML, so the page never shows
 * before it.
 *
 * The inline script runs before the overlay paints. On a later full load in
 * the same session it sets data-splash="off" on <html>, which hides the
 * overlay; on the first it sets "on" (the home page's entrance waits for it)
 * and then "off" once the animation has ended.
 */
import { LOGO_NAME_PATH, LOGO_VIEW_BOX } from "./logo";

/** Outline, fill and stamp end at 1680; hold 320; fade 240; and a little slack. */
const SPLASH_MS = 2300;

/** The full stop, as in the logo. */
const STOP = { x: 167.28, y: 23.36, width: 5.44, height: 5.44 };

const SCRIPT = `(function(){var d=document.documentElement;try{if(sessionStorage.getItem("td-splash")){d.dataset.splash="off";return}sessionStorage.setItem("td-splash","1")}catch(e){}d.dataset.splash="on";setTimeout(function(){d.dataset.splash="off"},${SPLASH_MS})})();`;

export function StartupSplash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div className="td-splash" aria-hidden="true">
        <svg viewBox={LOGO_VIEW_BOX}>
          <g className="td-splash__outline">
            <path d={LOGO_NAME_PATH} />
            <rect {...STOP} />
          </g>
          <path className="td-splash__name" d={LOGO_NAME_PATH} />
          <rect className="td-splash__scan" x="-0.4" y="-4" width="0.8" height="46" />
          <rect className="td-splash__stop" {...STOP} />
        </svg>
      </div>
    </>
  );
}
