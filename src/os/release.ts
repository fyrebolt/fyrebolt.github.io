// ===== Let go of, and nobody said =====
//
// A drag ends when the button comes up, and the page hears about that wherever the
// mouse has got to. Unless something gets in between: if a menu opens under it, or
// the system takes the mouse for something of its own, the button comes up in there,
// and what was being dragged would hang where it was until the next click.
//
// So every drag on the site is watched from here. No menu opens during one, and a
// mouse that turns up again with nothing held down has let go.

import { SLOP } from './stage.ts';

interface Press {
  x0: number;
  y0: number;
  /** Where it was last known to be down. */
  x: number;
  y: number;
  /** What it went down on. */
  target: EventTarget | null;
  /** What asked for everything it does from here on, if anything did: a drag. */
  held: Element | null;
}

export function startWatchingReleases(page: EventTarget = window) {
  let press: Press | null = null;

  const on = (types: string, fn: (e: PointerEvent) => void) => {
    for (const type of types.split(' ')) {
      const listen = (e: Event) => {
        if ((e as PointerEvent).pointerType === 'mouse') fn(e as PointerEvent);
      };
      page.addEventListener(type, listen, true);
    }
  };

  /** Say now what should have been said when it happened. */
  const makeGood = ({ pointerId }: PointerEvent) => {
    if (!press) return;
    const { x0, y0, x, y, target, held } = press;
    press = null;
    if (held?.hasPointerCapture(pointerId)) held.releasePointerCapture(pointerId);
    // What was dragged somewhere was let go of there. If nothing was, then what came
    // in between is what the press was for, and it wasn't a click.
    const dragged = held && Math.hypot(x - x0, y - y0) >= SLOP;
    (held ?? target)?.dispatchEvent(
      new PointerEvent(dragged ? 'pointerup' : 'pointercancel', {
        bubbles: true,
        cancelable: true,
        pointerId,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: x,
        clientY: y,
      }),
    );
  };

  on('pointerdown', (e) => {
    makeGood(e);
    if (e.button !== 0) return;
    const { clientX: x, clientY: y, target } = e;
    press = { x0: x, y0: y, x, y, target, held: null };
  });
  on('gotpointercapture', (e) => {
    if (press) press.held = e.target as Element;
  });
  on('pointermove', (e) => {
    if (!press) return;
    if (e.buttons === 0) return makeGood(e);
    press.x = e.clientX;
    press.y = e.clientY;
  });
  on('pointerup pointercancel', () => {
    press = null;
  });
  const noMenu = (e: Event) => {
    if (press?.held) e.preventDefault();
  };
  page.addEventListener('contextmenu', noMenu, true);
}
