import type { PointerEvent } from 'react';

/**
 * Has everything a pointer does from here on sent to what it went down on,
 * wherever it goes. Browsers refuse while a game holds the mouse, which can only
 * mean this is a finger, and a finger's movements come here without being asked.
 */
export function capture(e: PointerEvent<Element>) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    /* see above */
  }
}
