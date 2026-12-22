// ===== Reading the system from React =====

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { navigateInto, navigateUp, normalizePath, onNavigate } from './router.ts';
import { settings, subscribeSettings, type Settings } from './settings.ts';
import { stage, type IconPlace, type OSState } from './stage.ts';

/** One slice of the system's state. Return a primitive or an existing reference. */
export function useOS<T>(select: (s: OSState) => T): T {
  return useSyncExternalStore(stage.subscribe, () => select(stage.state));
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, settings);
}

export interface AppContextValue {
  id: string;
  /**
   * In front, with the keyboard and the pointer. False on the Home Screen, in
   * the switcher, and whenever another app is up — a good moment to pause.
   */
  active: boolean;
  /** Where sheets and dialogs go, so they stay inside the app's own window. */
  overlay: HTMLElement | null;
}

export const AppContext = createContext<AppContextValue>({
  id: '',
  active: true,
  overlay: null,
});

export const useApp = () => useContext(AppContext);

/**
 * Whether this app is in front. Apps are never unmounted for being in the
 * background, so anything that listens to `window`, or runs a loop, has to ask.
 */
export const useAppActive = () => useContext(AppContext).active;

/** Tell the stage where an icon is, so its app can fly out of it and back. */
export function useIcon<T extends HTMLElement>(id: string, place: IconPlace) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    return el ? stage.registerIcon(id, place, el) : undefined;
  }, [id, place]);
  return ref;
}

/** The time, ticking over as the minute (or second) does rather than some while after. */
export function useNow(every: 'minute' | 'second' = 'minute'): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const span = every === 'minute' ? 60_000 : 1000;
    let id = 0;
    const wait = () => {
      id = window.setTimeout(tick, span - (Date.now() % span) + 5);
    };
    const tick = () => {
      setNow(new Date());
      wait();
    };
    wait();
    return () => window.clearTimeout(id);
  }, [every]);
  return now;
}

/**
 * A page inside an app, kept in the address after the "#" so it can be linked
 * to and Back works. Once another app's address is showing it holds on to the
 * last one it had: the app is still open on that page, just not in front.
 */
export function useAppPage(route: string) {
  const read = () => decodeURIComponent(window.location.hash.slice(1));
  const [page, setPage] = useState(read);
  useEffect(
    () =>
      onNavigate(() => {
        if (normalizePath(window.location.pathname) === route) setPage(read());
      }),
    [route],
  );
  const open = useCallback((id: string) => navigateInto(`${route}#${id}`), [route]);
  const close = useCallback(() => navigateUp(route), [route]);
  return { page: page || null, open, close };
}
