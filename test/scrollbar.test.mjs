// Tests for src/ios/scrollbar.ts — how long a scroll bar is, and where it goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thumb } from '../src/ios/scrollbar.ts';

test('a page that fits has no bar', () => {
  assert.equal(thumb(600, 600, 0, 580), null);
  assert.equal(thumb(600, 601, 0, 580), null, 'half a pixel over is not more to see');
});

test('it is as much of its track as the screen is of the page, and runs end to end', () => {
  const top = thumb(500, 1000, 0, 480);
  assert.deepEqual(top, { size: 240, at: 0 });
  assert.deepEqual(thumb(500, 1000, 250, 480), { size: 240, at: 120 });
  const bottom = thumb(500, 1000, 500, 480);
  assert.equal(bottom.at + bottom.size, 480);
});

test('on a very long page it is still big enough to see, and still reaches the end', () => {
  const { size, at } = thumb(500, 90_000, 89_500, 480);
  assert.ok(size >= 30, `${size}px`);
  assert.equal(at + size, 480);
});

test('pulled past an end, it is squeezed against it', () => {
  const over = thumb(500, 1000, -60, 480);
  assert.deepEqual(over, { size: 180, at: 0 });
  const under = thumb(500, 1000, 560, 480);
  assert.deepEqual(under, { size: 180, at: 300 });
  assert.ok(thumb(500, 1000, -5000, 480).size >= 8, 'never to nothing');
});

test('there is no bar where there is no room for one', () => {
  assert.equal(thumb(60, 400, 0, 40), null);
});
