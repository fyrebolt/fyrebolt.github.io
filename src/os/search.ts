import { HOME_APPS, type AppDef } from './apps.ts';

/** Matches on what an app is called first, then on what it says it does. */
export function searchApps(query: string, apps: readonly AppDef[] = HOME_APPS): AppDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const rank = (a: AppDef) => {
    const name = a.label.toLowerCase();
    if (name.startsWith(q)) return 0;
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (name.includes(q)) return 2;
    if (a.blurb.toLowerCase().includes(q)) return 3;
    return -1;
  };
  return apps
    .map((a) => ({ a, r: rank(a) }))
    .filter(({ r }) => r >= 0)
    .sort((x, y) => x.r - y.r)
    .map(({ a }) => a);
}
