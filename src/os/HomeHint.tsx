import { useEffect, useRef, useState } from 'react';
import { appById } from './apps';
import { isTouchscreen } from './device';
import { useOS } from './hooks';
import { stage } from './stage';

const KEY = 'ipad.home-hint';
/** Said this many times and not taken up, it isn't wanted. */
const TRIES = 3;
/** Once an app has settled in, in ms, and for how long. */
const WAIT = 1500;
const STAY = 5200;

const PRESSES = ['pointerdown', 'keydown'] as const;

const read = () => {
  try {
    return Number(localStorage.getItem(KEY) ?? 0);
  } catch {
    // No way to remember having said it. Better not to say it every time.
    return TRIES;
  }
};
const write = (n: number) => {
  try {
    localStorage.setItem(KEY, String(n));
  } catch {
    /* nothing to be done */
  }
};

/**
 * Somebody who has never used this before opens an app, and the way out of it is
 * a thin line at the bottom of the screen. This says so, until the first time
 * they have found their way back.
 */
export default function HomeHint() {
  const inApp = useOS((s) => s.view === 'app');
  const busy = useOS((s) => s.dragging || s.panel !== null || s.dockUp);
  const [showing, setShowing] = useState(false);
  const wasInApp = useRef(false);

  useEffect(() => {
    if (!inApp) {
      // They have found their way out of one, so they know how.
      if (wasInApp.current) write(TRIES);
      return;
    }
    wasInApp.current = true;
    if (read() >= TRIES) return;
    const on = window.setTimeout(() => {
      setShowing(true);
      write(read() + 1);
    }, WAIT);
    const off = window.setTimeout(() => setShowing(false), WAIT + STAY);
    const stop = () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
      setShowing(false);
    };
    // Whoever has started playing has no eyes for it, and it would be over
    // something they need.
    const playing = appById(stage.state.front)?.category === 'games';
    if (playing) for (const e of PRESSES) window.addEventListener(e, stop, true);
    return () => {
      stop();
      for (const e of PRESSES) window.removeEventListener(e, stop, true);
    };
  }, [inApp]);

  return (
    <p className="home-hint" data-on={(showing && !busy) || undefined} aria-hidden={!showing}>
      {isTouchscreen() ? 'Swipe up to go Home' : 'Swipe up, or click, to go Home'}
    </p>
  );
}
