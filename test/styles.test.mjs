// Tests for the stylesheets: things that look right on the dev server and are
// different once the site is built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const sheets = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.css'));

test('nothing asks for backdrop blur by its old name', () => {
  // The build adds the -webkit- version for the browsers that need it. Written by
  // hand after the standard one, it makes the minifier drop the standard one, and
  // every pane of glass on the iPad stops blurring in Chrome and Firefox.
  for (const file of sheets) {
    const css = readFileSync(src + file, 'utf8');
    assert.ok(!css.includes('-webkit-backdrop-filter'), `${file}: write only backdrop-filter`);
  }
});

test('no rule has both transform and one of the properties that go with it', () => {
  // To a browser they add up. To the minifier, transform is a shorthand for all of
  // them: it throws away any that came before it and folds in any that come after.
  // Something centred with translate: -50% that also slid in with a transform was
  // centred on the dev server and half its own width out on the real site.
  for (const file of sheets) {
    const css = readFileSync(src + file, 'utf8').replace(/\/\*.*?\*\//gs, '');
    for (const [, block] of css.matchAll(/\{([^{}]*)\}/g)) {
      const props = block.split(';').map((line) => line.split(':')[0].trim());
      if (!props.includes('transform')) continue;
      const beside = props.filter((prop) => ['translate', 'rotate', 'scale'].includes(prop));
      assert.deepEqual(beside, [], `${file}: beside transform in {${block}}`);
    }
  }
});

test('no two apps style the same class', () => {
  // They are all on one page, along with the styles of every app that has been
  // opened or fetched ahead. A wallpaper in Settings and the sheet in Printer were
  // both .paper once, and the sheet came out see-through.
  const shared = ['index.css', 'home', 'ios', 'os', 'tracker'];
  const owner = new Map();
  for (const file of sheets) {
    const app = file.split(/[\\/]/)[0];
    if (shared.includes(app)) continue;
    const css = readFileSync(src + file, 'utf8').replace(/\/\*.*?\*\//gs, '');
    for (const [, selectors] of css.matchAll(/([^{};]+)\{/g)) {
      if (selectors.trim().startsWith('@')) continue;
      for (const selector of selectors.split(/,(?![^(]*\))/)) {
        const name = selector.match(/\.([\w-]+)/)?.[0];
        // What the iPad itself is made of, narrowed down to something of the app's.
        if (!name || /^\.(win|menu|gs|gs-scrim|ios-btn|ios-btn-primary|art)$/.test(name)) continue;
        assert.equal(owner.get(name) ?? app, app, `${name} belongs to ${owner.get(name)}`);
        owner.set(name, app);
      }
    }
  }
  assert.ok(owner.size > 200, 'found their classes');
});
