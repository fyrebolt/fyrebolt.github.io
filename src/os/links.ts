import { appForPath } from './router.ts';
import { stage } from './stage.ts';

interface Click {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}

/** Leaves ⌘-click, middle-click and friends to the browser. */
export function isPlainClick(e: Click): boolean {
  return (
    !e.defaultPrevented &&
    e.button === 0 &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  );
}

/**
 * After a drag with a mouse, the pointer is usually still over whatever it began
 * on, and letting go there counts as a click. It wasn't meant as one.
 */
export function swallowClick() {
  const swallow = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener('click', swallow, true), 60);
}

/**
 * Handles a click anywhere on the iPad that turns out to be on a link to one of
 * its own apps. Apps can therefore link to each other with an ordinary
 * `<a href="/printer/">` and need to know nothing about windows: the other app
 * slides in alongside, with a way back in the status bar.
 */
export function followAppLink(e: Click & { target: EventTarget; preventDefault: () => void }) {
  if (!isPlainClick(e)) return;
  const link = (e.target as Element).closest?.('a[href]');
  if (!(link instanceof HTMLAnchorElement)) return;
  if (link.target && link.target !== '_self') return;
  if (link.hasAttribute('download') || link.origin !== window.location.origin) return;
  if (link.pathname === '/' && !link.hash) {
    e.preventDefault();
    stage.goHome();
    return;
  }
  const app = appForPath(link.pathname);
  // A bare "#section" link belongs to the app it is in.
  if (!app || app.route === window.location.pathname) return;
  e.preventDefault();
  stage.launch(app.id, { via: 'link', url: link.pathname + link.search + link.hash });
}
