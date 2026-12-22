// ===== App registry =====
//
// The single source of truth for what is installed on the iPad. Add one entry
// here (plus its icon in icons/ and its page in vite.config.ts) and the app
// turns up on the Home Screen, in the App Library, in Search and in the App
// Switcher. Nothing else needs to change.
//
// This file stays free of JSX and of eager imports: every page on the site
// loads it, so the only thing it may cost is its own few hundred bytes. Each
// app's code arrives through `load()` the first time someone reaches for it.

import type { ComponentType } from 'react';

export type AppCategory = 'essentials' | 'games' | 'creativity' | 'social';

export interface AppDef {
  /** Stable id; also the name of its icon file. */
  id: string;
  /** Label shown under the icon. */
  label: string;
  /** Browser-tab title while it is in front. Matches the <title> in its HTML. */
  title: string;
  /** Real, bookmarkable address (its own Vite entry point). */
  route: string;
  /** One line on what it is, for Search and screen readers. */
  blurb: string;
  category: AppCategory;
  /**
   * `light` for apps that are always dark, so the clock over them has to be
   * white; their window gets the dark palette with it. Left out, both follow the
   * system.
   */
  statusBar?: 'light';
  /** What the window is filled with until the app has loaded. */
  background: string;
  /** Pinned to the Dock. */
  dock?: boolean;
  /** Has a page and can be opened by link, but isn't put in front of anyone. */
  unlisted?: boolean;
  load: () => Promise<{ default: ComponentType }>;
}

export const APPS: readonly AppDef[] = [
  {
    id: 'appstore',
    label: 'App Store',
    title: 'App Store | Hastin Chen',
    route: '/appstore/',
    blurb: 'A portfolio of past projects.',
    category: 'essentials',
    background: 'var(--color-bg-plain)',
    dock: true,
    load: () => import('../appstore/AppStore.tsx'),
  },
  {
    id: 'about',
    label: 'About Me',
    title: 'About Me | Hastin Chen',
    route: '/about/',
    blurb: 'Who I am, what I write, how to reach me.',
    category: 'essentials',
    background: 'var(--color-bg-primary)',
    dock: true,
    load: () => import('../about/AboutApp.tsx'),
  },
  {
    id: 'printer',
    label: 'Printer',
    title: 'Printer | Hastin Chen',
    route: '/printer/',
    blurb: 'View my résumé as a printed page.',
    category: 'essentials',
    background: 'var(--color-bg-primary)',
    dock: true,
    load: () => import('../printer/Printer.tsx'),
  },
  {
    id: 'camera',
    label: 'Camera',
    title: 'Camera | Hastin Chen',
    route: '/video/',
    blurb: 'The in-browser video editor.',
    category: 'creativity',
    statusBar: 'light',
    background: '#000000',
    dock: true,
    load: () => import('../video/VideoApp.tsx'),
  },
  {
    id: 'gif',
    label: 'GIF Shop',
    title: 'GIF Shop | Hastin Chen',
    route: '/gif/',
    blurb: 'Turn any video into a full-quality GIF, in the browser.',
    category: 'creativity',
    background: 'var(--color-bg-primary)',
    load: () => import('../gif/GifApp.tsx'),
  },
  {
    id: 'game',
    label: 'Drift',
    title: 'Drift | Hastin Chen',
    route: '/game/',
    blurb: 'A cursor game that takes the cursor.',
    category: 'games',
    statusBar: 'light',
    background: '#070912',
    load: () => import('../game/GameApp.tsx'),
  },
  {
    id: 'feed',
    label: 'Doomscroll',
    title: 'Doomscroll | Hastin Chen',
    route: '/feed/',
    blurb: 'A feed game that takes the scroll wheel.',
    category: 'games',
    statusBar: 'light',
    background: '#070912',
    load: () => import('../feed/FeedApp.tsx'),
  },
  {
    id: 'retake',
    label: 'Retake',
    title: 'Retake | Hastin Chen',
    route: '/retake/',
    blurb: 'A platformer where you cooperate with your own past attempts.',
    category: 'games',
    statusBar: 'light',
    background: '#0b0d14',
    load: () => import('../retake/RetakeApp.tsx'),
  },
  {
    id: 'instagram',
    label: 'Instagram',
    title: 'Instagram Tracker | Hastin Chen',
    route: '/instagram/',
    blurb: 'Track my follower count and daily follows/unfollows.',
    category: 'social',
    background: 'var(--color-bg-primary)',
    load: () => import('../instagram/InstagramTracker.tsx'),
  },
  {
    id: 'settings',
    label: 'Settings',
    title: 'Settings | Hastin Chen',
    route: '/settings/',
    blurb: 'Dark mode, wallpaper, sound, and how to get around.',
    category: 'essentials',
    background: 'var(--color-bg-primary)',
    load: () => import('../settings/SettingsApp.tsx'),
  },
  // The LinkedIn tracker still builds and still opens at /linkedin/, but it
  // isn't finished — LinkedIn cuts off a scripted session after a handful of
  // requests, so the daily pull can't be relied on yet — and the Home Screen is
  // for things that work. Delete `unlisted` to put it back; see the README
  // section for what's outstanding.
  {
    id: 'linkedin',
    label: 'LinkedIn',
    title: 'LinkedIn Tracker | Hastin Chen',
    route: '/linkedin/',
    blurb: 'Connections, followers and profile views over time.',
    category: 'social',
    background: 'var(--color-bg-primary)',
    unlisted: true,
    load: () => import('../linkedin/LinkedInTracker.tsx'),
  },
  // The frozen one-tool-at-a-time editor, linked from Camera's own toolbar.
  {
    id: 'camera-classic',
    label: 'Camera Classic',
    title: 'Camera (classic) | Hastin Chen',
    route: '/video-classic/',
    blurb: 'The original video editor, one tool per page.',
    category: 'creativity',
    statusBar: 'light',
    background: '#000000',
    unlisted: true,
    load: () => import('../video-classic/ClassicApp.tsx'),
  },
];

/** What a visitor is shown: everything that isn't `unlisted`. */
export const HOME_APPS = APPS.filter((a) => !a.unlisted);
export const DOCK_APPS = HOME_APPS.filter((a) => a.dock);

const BY_ID = new Map(APPS.map((a) => [a.id, a]));

export function appById(id: string | null | undefined): AppDef | undefined {
  return id ? BY_ID.get(id) : undefined;
}
