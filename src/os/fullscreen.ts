// ===== Full screen =====
//
// Two things at once: the display fills the window, without an iPad around it,
// and the window fills the monitor. A page inside someone else's frame may not
// be allowed the second, and gets the first on its own.

import { isTouchscreen } from './device.ts';
import { setSettings, settings } from './settings.ts';

/** On a phone the display fills the window already, and there may be nothing more to ask for. */
export const canFillScreen = () => document.fullscreenEnabled || !isTouchscreen();

export function setFullScreen(on: boolean) {
  setSettings({ expanded: on });
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/** Esc leaves full screen without asking us; put the iPad back when it does. */
export function followFullScreen(): () => void {
  const read = () => {
    if (!document.fullscreenElement && settings().expanded) setSettings({ expanded: false });
  };
  document.addEventListener('fullscreenchange', read);
  return () => document.removeEventListener('fullscreenchange', read);
}
