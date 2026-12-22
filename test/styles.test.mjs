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
