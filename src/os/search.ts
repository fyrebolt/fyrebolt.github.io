// ===== Search =====
//
// One idea of what counts as a match, shared by Search and the App Library.
// Kept away from React and the document so it can be tested.

import { HOME_APPS, type AppDef } from './apps.ts';
import { PLACES, type Place } from './places.ts';

/** Lower case and without its accents: "resume" has to find "Résumé". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}.+#]+/u).filter(Boolean);

/** Whether a word is the start of another, give or take being a plural. */
const starts = (word: string, typed: string) =>
  word.startsWith(typed) || (typed.length > 3 && typed.endsWith('s') && word.startsWith(typed.slice(0, -1)));

/**
 * How well a query fits something called `name`, about which `also` can be said.
 * The lower the better, and -1 is not at all:
 *
 *   0  the name starts with it          "dri"  → Drift
 *   1  a word in the name does          "me"   → About Me
 *   2  it is somewhere in the name      "roll" → Doomscroll
 *   3  a word said about it starts so   "cv"   → Résumé
 *   4  every word typed fits somewhere  "dark settings"
 */
export function rank(query: string, name: string, also = ''): number {
  const q = fold(query).replace(/\s+/g, ' ');
  if (!q) return -1;
  const title = fold(name);
  if (title.startsWith(q)) return 0;
  const words = wordsOf(title);
  // From the start of any word on, so that "store" and "screen capture" count.
  if (words.some((w) => w.startsWith(q)) || title.includes(` ${q}`)) return 1;
  if (q.length > 1 && title.includes(q)) return 2;
  const more = fold(also);
  // One letter is the start of nearly everything.
  if (q.length < 2) return -1;
  const extra = wordsOf(more);
  if (extra.some((w) => starts(w, q)) || more.includes(` ${q}`)) return 3;
  const all = [...words, ...extra];
  const typed = q.split(' ');
  if (typed.length > 1 && typed.every((t) => all.some((w) => starts(w, t)))) return 4;
  return -1;
}

/** The ones that match, best first, and otherwise in the order they came. */
export function ranked<T>(
  query: string,
  items: readonly T[],
  describe: (item: T) => [name: string, also?: string],
): { item: T; rank: number }[] {
  return items
    .map((item) => ({ item, rank: rank(query, ...describe(item)) }))
    .filter((r) => r.rank >= 0)
    .sort((a, b) => a.rank - b.rank);
}

const describeApp = (a: AppDef): [string, string] => [a.label, `${a.blurb} ${a.category}`];

/** Apps by name, or by what they say they do. */
export function searchApps(query: string, apps: readonly AppDef[] = HOME_APPS): AppDef[] {
  return ranked(query, apps, describeApp).map((r) => r.item);
}

export type Hit = { kind: 'app'; app: AppDef } | { kind: 'place'; place: Place };

export interface HitGroup {
  title: string;
  hits: Hit[];
}

/** How many of one sort of thing are worth listing. */
const MOST = 5;

/**
 * Everything on the iPad that matches, sorted into groups. The best of them all
 * comes first, on its own; if that is an app, a few places inside it come along.
 */
export function searchEverything(
  query: string,
  apps: readonly AppDef[] = HOME_APPS,
  places: readonly Place[] = PLACES,
): HitGroup[] {
  const appHits = ranked(query, apps, describeApp);
  const placeHits = ranked(query, places, (p) => [p.title, `${p.detail} ${p.words ?? ''}`]);
  const [app] = appHits;
  const [place] = placeHits;
  if (!app && !place) return [];

  const top: Hit[] = [];
  const shown = new Set<unknown>();
  // Called the same, the app wins: it is the bigger thing, and leads to the other
  // anyway. Merely mentioning it, the place does: it is exactly what was meant.
  const wins = !place || (app && (app.rank < 3 ? app.rank <= place.rank : app.rank < place.rank));
  if (app && wins) {
    top.push({ kind: 'app', app: app.item });
    shown.add(app.item);
    for (const p of quickPlaces(app.item.id, places)) {
      top.push({ kind: 'place', place: p });
      shown.add(p);
    }
  } else {
    top.push({ kind: 'place', place: place.item });
    shown.add(place.item);
  }

  const groups: HitGroup[] = [{ title: 'Top Hit', hits: top }];
  const rest = appHits.filter((r) => !shown.has(r.item)).slice(0, MOST);
  if (rest.length) {
    groups.push({ title: 'Apps', hits: rest.map((r) => ({ kind: 'app', app: r.item })) });
  }
  for (const title of new Set(places.map((p) => p.group))) {
    const hits = placeHits
      .filter((r) => r.item.group === title && !shown.has(r.item))
      .slice(0, MOST)
      .map((r): Hit => ({ kind: 'place', place: r.item }));
    if (hits.length) groups.push({ title, hits });
  }
  return groups;
}

/** The few places in an app worth a short cut: under it in Search, and in its icon's menu. */
export function quickPlaces(appId: string, places: readonly Place[] = PLACES): Place[] {
  return places.filter((p) => p.app === appId && p.quick).slice(0, 3);
}
