// Tests for src/os/apps.ts: that every app on the iPad has all its parts.
//
// An app is an entry in the registry, a page of its own, a line in the build and
// an icon. Forget one and nothing complains: the site builds, and the app is a
// blank square, or a 404 for anyone who reloads it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { APPS, DOCK_APPS, HOME_APPS } from '../src/os/apps.ts';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path) => readFileSync(at(path), 'utf8');

test('every app has a page, titled the same, that starts the iPad', () => {
  for (const app of APPS) {
    const page = `${app.route.slice(1)}index.html`;
    assert.ok(existsSync(at(page)), `${app.id}: no ${page}`);
    const html = read(page);
    assert.ok(html.includes(`<title>${app.title}</title>`), `${page} isn’t titled “${app.title}”`);
    assert.ok(html.includes('src="/src/main.tsx"'), `${page} doesn’t load the iPad`);
    assert.ok(html.includes('viewport-fit=cover'), `${page} doesn’t go to the edges of a phone`);
  }
});

test('every page is in the build', () => {
  const config = read('vite.config.ts');
  for (const app of APPS) {
    const page = `${app.route.slice(1)}index.html`;
    assert.ok(config.includes(`'${page}'`), `${page} is missing from vite.config.ts`);
  }
});

test('every app has an icon and some code', () => {
  for (const app of APPS) {
    assert.ok(existsSync(at(`src/os/icons/${app.id}.svg`)), `no icon for ${app.id}`);
    const [, file] = app.load.toString().match(/import\(['"]\.\.\/(.+?)['"]\)/) ?? [];
    assert.ok(file && existsSync(at(`src/${file}`)), `${app.id} loads ${file}`);
  }
});

test('no two apps share an id, a name or an address', () => {
  for (const key of ['id', 'label', 'route']) {
    assert.equal(new Set(APPS.map((a) => a[key])).size, APPS.length, key);
  }
});

test('the Dock has room for what is in it', () => {
  assert.ok(DOCK_APPS.length >= 1 && DOCK_APPS.length <= 4, 'four is what fits on a phone');
  assert.ok(DOCK_APPS.every((a) => HOME_APPS.includes(a)));
});
