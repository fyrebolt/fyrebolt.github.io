// ===== Addresses =====
//
// Every app keeps the address it always had — /game/ is Drift whether you
// tapped its icon, typed it, or followed a link from somewhere else — but
// moving between them no longer loads a page. The browser's own history does
// the bookkeeping, so Back and Forward open and close apps too.

import { APPS, type AppDef } from './apps.ts';

/** `/game`, `/game/` and `/game/index.html` are all the same place. */
export function normalizePath(pathname: string): string {
  const path = pathname.replace(/index\.html$/, '').replace(/\/+$/, '');
  return `${path}/`;
}

/** Which app an address belongs to. Null is the Home Screen. */
export function appForPath(pathname: string, apps: readonly AppDef[] = APPS): AppDef | null {
  const path = normalizePath(pathname);
  return apps.find((a) => a.route === path) ?? null;
}

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called on every address change, whoever caused it. */
export function onNavigate(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of [...listeners]) fn();
}

/** The current address, minus the origin. */
export function currentUrl(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

/**
 * Change the address without loading anything. Going to where you already are
 * replaces the entry instead of stacking a copy, so Back always goes somewhere.
 */
export function navigate(
  url: string,
  { replace = false, state = null }: { replace?: boolean; state?: unknown } = {},
) {
  if (replace || url === currentUrl()) window.history.replaceState(state, '', url);
  else window.history.pushState(state, '', url);
  emit();
}

/** Down a level inside an app, remembering the way up. */
export function navigateInto(url: string) {
  navigate(url, { state: { up: currentUrl() } });
}

/**
 * Up a level inside an app. That is usually what the browser's own Back would
 * do, in which case it is exactly what happens. But not always: someone who
 * arrived on a link straight to a page has nothing of ours behind them, and an
 * app's Back button must never leave the app.
 */
export function navigateUp(parent: string) {
  const state = window.history.state as { up?: string } | null;
  if (state?.up === parent) window.history.back();
  else navigate(parent, { replace: true });
}

let listening = false;
/** Start following Back, Forward and hash links. Safe to call more than once. */
export function startRouter() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', emit);
}
