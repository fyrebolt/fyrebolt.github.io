// ===== Fetching the apps before they are wanted =====
//
// A mouse on its way to an icon gives enough warning to have the app here by the
// time it is clicked. A finger gives none, and what it opened was an empty window
// for the better part of a second. So once the page has loaded, and whenever
// nothing is moving, the rest of the iPad is quietly fetched: about as much as a
// photograph, all told.

import { HOME_APPS } from './apps.ts';
import { stage } from './stage.ts';

/** How long after the page itself has loaded, in ms. */
const AFTER = 900;
/** How long to leave an iPad that is being used alone, in ms, before looking again. */
const BUSY = 400;

/** Someone counting their megabytes, or waiting for each one of them. */
function sparing(): boolean {
  const { connection: link } = navigator as {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return !navigator.onLine || !!link?.saveData || !!link?.effectiveType?.includes('2g');
}

/** A moment when neither the iPad nor the browser has anything better to do. */
const lull = () =>
  new Promise<void>((resolve) => {
    const look = () => {
      if (stage.state.moving || stage.state.dragging) setTimeout(look, BUSY);
      else if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 2000 });
      // Safari.
      else setTimeout(resolve, 120);
    };
    look();
  });

/** One at a time, in the order they are on the Home Screen. */
async function fetchAhead() {
  if (sparing()) return;
  for (const app of HOME_APPS) {
    await lull();
    await stage.load(app.id);
  }
}

export function startFetchingAhead() {
  const soon = () => setTimeout(() => void fetchAhead(), AFTER);
  if (document.readyState === 'complete') soon();
  else window.addEventListener('load', soon, { once: true });
}
