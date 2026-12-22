// ===== System settings =====
//
// What Control Center changes. One small object, kept in localStorage so the
// iPad comes back the way it was left, and read from anywhere — React through
// `useSettings()`, everything else through `settings()`.

export type Theme = 'auto' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  /** Id of an entry in wallpapers.ts. */
  wallpaper: string;
  /** DIMMEST – 1. Dims the display; it cannot make it brighter than it is. */
  brightness: number;
  /** 0 – 1. For the games and Camera's preview; what Camera exports is untouched. */
  volume: number;
  /** Crossfades instead of movement. On top of the browser's own preference. */
  reduceMotion: boolean;
  /** Lets the display fill the window, without the iPad around it. */
  expanded: boolean;
}

const KEY = 'ipad.settings.v1';

/** As dark as it goes. Any further and there would be no seeing how to undo it. */
export const DIMMEST = 0.25;

export const DEFAULTS: Settings = {
  theme: 'auto',
  wallpaper: 'tide',
  brightness: 1,
  volume: 0.8,
  reduceMotion: false,
  expanded: false,
};

const num = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

/** Whatever was stored, made safe: an old or hand-edited value must not brick the page. */
export function parseSettings(raw: string | null): Settings {
  let v: Partial<Record<keyof Settings, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (parsed && typeof parsed === 'object') v = parsed;
  } catch {
    /* not JSON — start over */
  }
  return {
    theme: v.theme === 'light' || v.theme === 'dark' ? v.theme : 'auto',
    wallpaper: typeof v.wallpaper === 'string' ? v.wallpaper : DEFAULTS.wallpaper,
    brightness: num(v.brightness, DIMMEST, 1, DEFAULTS.brightness),
    volume: num(v.volume, 0, 1, DEFAULTS.volume),
    reduceMotion: v.reduceMotion === true,
    // Never remembered: arriving on the site should always show the iPad.
    expanded: false,
  };
}

let current: Settings = (() => {
  try {
    return parseSettings(localStorage.getItem(KEY));
  } catch {
    return DEFAULTS;
  }
})();

const listeners = new Set<() => void>();

export function settings(): Settings {
  return current;
}

export function subscribeSettings(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode — it just won't stick */
  }
  for (const fn of [...listeners]) fn();
}

/** What the volume goes back to when it is no longer silent. */
let audible = DEFAULTS.volume;

export function setSilent(on: boolean) {
  if (on && current.volume > 0) audible = current.volume;
  setSettings({ volume: on ? 0 : audible });
}

const mql = (q: string) => (typeof window === 'undefined' ? null : window.matchMedia(q));

/** Whether the visitor's own system asks for less motion. */
export const prefersLessMotion = () =>
  mql('(prefers-reduced-motion: reduce)')?.matches ?? false;

/** Either switch is enough: theirs, or ours. */
export const reducedMotion = () => current.reduceMotion || prefersLessMotion();

/** What the visitor's own system is set to. */
export const prefersDark = () => mql('(prefers-color-scheme: dark)')?.matches ?? false;

/** Light or dark, once "follow the visitor's own system" has been resolved. */
export function resolvedTheme(): 'light' | 'dark' {
  if (current.theme !== 'auto') return current.theme;
  return prefersDark() ? 'dark' : 'light';
}

/**
 * Put the settings CSS cares about where CSS can see them. Called before the
 * first render, so the page never appears in one theme and changes to another.
 */
export function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme();
  if (current.reduceMotion) root.dataset.motion = 'reduced';
  else delete root.dataset.motion;
}

let applied = false;
export function startSettings() {
  applySettings();
  if (applied) return;
  applied = true;
  subscribeSettings(applySettings);
  mql('(prefers-color-scheme: dark)')?.addEventListener('change', () => {
    applySettings();
    // Nothing in here has changed, but what `auto` means has.
    current = { ...current };
    for (const fn of [...listeners]) fn();
  });
}
