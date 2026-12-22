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
