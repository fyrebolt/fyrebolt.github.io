// Tests for src/os/search.ts and src/os/places.ts: what Search finds, and that
// everything it finds is really there.
//
// The words below are ones a visitor might type, checked against the site's own
// apps and places. What the projects and posts are called is left out of it, so
// that changing those never breaks a test.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { appById, HOME_APPS } from '../src/os/apps.ts';
import { PLACES, SUGGESTED } from '../src/os/places.ts';
import { appForPath } from '../src/os/router.ts';
import { quickPlaces, rank, searchApps, searchEverything } from '../src/os/search.ts';
import { PROJECTS } from '../src/appstore/projects.ts';
import { SETTINGS_PAGES } from '../src/settings/pages.ts';

const idOf = (hit) => (hit.kind === 'app' ? hit.app.id : hit.place.id);
const top = (q) => {
  const [first] = searchEverything(q);
  return first ? idOf(first.hits[0]) : null;
};

test('the nearer a name is to what was typed, the higher it comes', () => {
  const order = [
    ['dri', 'Drift', ''],
    ['me', 'About Me', ''],
    ['roll', 'Doomscroll', ''],
    ['cv', 'Résumé', 'cv curriculum vitae'],
    ['dark settings', 'Display', 'dark mode settings'],
  ].map((args) => rank(...args));
  assert.deepEqual(order, [0, 1, 2, 3, 4]);
  assert.equal(rank('xyz', 'Drift', 'a game'), -1);
});

test('accents, capitals and spaces are not held against anyone', () => {
  for (const q of ['resume', 'RESUME', 'Résumé', '  résumé ', 'Resum']) {
    assert.equal(top(q), 'resume', q);
  }
});

test('one letter looks at how names begin, and no further', () => {
  assert.equal(rank('d', 'Drift', ''), 0);
  assert.equal(rank('m', 'About Me', ''), 1);
  assert.equal(rank('r', 'Drift', 'racing'), -1);
});

test('people find what they are after', () => {
  const wants = {
    cv: 'resume',
    hire: 'contact',
    email: 'contact',
    dark: 'settings-display',
    'dark mode': 'settings-display',
    background: 'settings-wallpaper',
    mute: 'settings-sounds',
    shortcuts: 'settings-gestures',
    drift: 'game',
    gif: 'gif',
    'video editor': 'camera',
    followers: 'instagram',
    portfolio: 'appstore',
    projects: 'appstore',
    settings: 'settings',
    source: 'github',
  };
  for (const [q, id] of Object.entries(wants)) assert.equal(top(q), id, q);
});

test('nothing typed, or nonsense, finds nothing', () => {
  for (const q of ['', '   ', 'zzzzz', '?']) assert.deepEqual(searchEverything(q), [], q);
});

test('nothing is listed twice, and no group is empty', () => {
  for (const q of ['a', 'an', 'me', 's', 'settings', 'app', 'game', 'about', 'store', 'in']) {
    const groups = searchEverything(q);
    const hits = groups.flatMap((g) => g.hits);
    assert.equal(new Set(hits.map((h) => h.app ?? h.place)).size, hits.length, q);
    assert.ok(groups.every((g) => g.hits.length > 0), q);
  }
});

test('the App Library finds apps the same way', () => {
  assert.equal(searchApps('game')[0].id, 'game');
  assert.deepEqual(
    searchApps('games').map((a) => a.category),
    ['games', 'games', 'games'],
  );
  assert.deepEqual(searchApps(''), []);
});

test('what isn’t shown on the Home Screen isn’t found either', () => {
  for (const q of ['linkedin', 'classic']) assert.deepEqual(searchEverything(q), [], q);
});

test('every place leads to something that exists', () => {
  const pages = {
    appstore: PROJECTS.map((p) => p.id),
    settings: SETTINGS_PAGES.map((p) => p.id),
    about: ['skills', 'writing', 'contact'],
    printer: [''],
  };
  for (const p of PLACES) {
    if (!p.app) {
      assert.match(p.url, /^https:\/\//, p.id);
      continue;
    }
    const url = new URL(p.url, 'http://ipad.test');
    assert.equal(appForPath(url.pathname), appById(p.app), `${p.id} is in the app it says`);
    assert.ok(HOME_APPS.includes(appById(p.app)), `${p.id} is in an app visitors are shown`);
    assert.ok(pages[p.app].includes(url.hash.slice(1)), `${p.id}: no such page as ${p.url}`);
  }
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length, 'ids are unique');
  assert.equal(SUGGESTED.length, 3, 'all the suggestions exist');
});

test('an icon’s menu stays short', () => {
  for (const a of HOME_APPS) assert.ok(quickPlaces(a.id).length <= 3, a.id);
});
