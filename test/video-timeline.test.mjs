// Tests for the small decisions behind Camera's timeline: what is marked along
// the top of it, how a moment is written, and what counts as selected.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { clockTenths, clockTime } from '../src/video/project/constants.ts';
import { ADD_GROUPS, canRename, kindOf, layerLabel } from '../src/video/project/kinds.ts';
import { markLabel, marksFor } from '../src/video/project/ruler.ts';
import { NOTHING, selectionAfter } from '../src/video/project/selection.ts';

// ===== The ruler =====

test('the numbers never run into each other, or leave a gap you could lose yourself in', () => {
  for (let pps = 0.05; pps < 2000; pps *= 1.13) {
    const { step, parts } = marksFor(pps);
    const apart = step * pps;
    assert.ok(apart >= 62, `${pps.toFixed(2)} px a second: ${apart.toFixed(0)} px apart`);
    if (pps > 0.2 && pps < 600) assert.ok(apart <= 190, `${pps.toFixed(2)}: ${apart.toFixed(0)} px`);
    assert.ok(Number.isInteger(parts) && parts > 1);
  }
});

test('no two marks in a row are written the same', () => {
  for (const pps of [3, 20, 62, 100, 310, 620, 1200]) {
    const { step } = marksFor(pps);
    const labels = Array.from({ length: 40 }, (_, i) => markLabel(i * step, step));
    assert.equal(new Set(labels).size, labels.length, `${step}s: ${labels.slice(0, 4)}`);
  }
});

test('a moment is written the way a clock would', () => {
  assert.deepEqual([0, 7, 65, 600].map((s) => markLabel(s, 1)), ['0:00', '0:07', '1:05', '10:00']);
  assert.deepEqual([0.1, 0.30000000000000004, 59.9].map((s) => markLabel(s, 0.1)), ['0:00.1', '0:00.3', '0:59.9']);
});

test('eight seconds is 0:08, even when the arithmetic says a hair less', () => {
  assert.equal(clockTime(8 - 1e-13), '0:08');
  assert.equal(clockTenths(8 - 1e-13), '0:08.0');
  assert.equal(clockTenths(59.96), '0:59.9', 'and it never gets ahead of itself');
  assert.equal(clockTenths(61.25), '1:01.2');
  for (const odd of [NaN, Infinity, -4]) assert.equal(clockTenths(odd), '0:00.0');
});

// ===== What is selected =====

test('there is only ever one thing selected', () => {
  let now = selectionAfter(NOTHING, { clip: 'a' });
  assert.deepEqual(now, { ...NOTHING, clip: 'a' });
  now = selectionAfter(now, { layer: 'b' });
  assert.deepEqual(now, { ...NOTHING, layer: 'b' });
  now = selectionAfter(now, { cut: 0 });
  assert.deepEqual(now, { ...NOTHING, cut: 0 }, 'the first cut is a cut like any other');
});

test('letting go of one thing leaves the others alone', () => {
  const now = selectionAfter(NOTHING, { clip: 'a' });
  assert.equal(selectionAfter(now, { layer: null }), now);
  assert.deepEqual(selectionAfter(now, { clip: null }), NOTHING);
});

test('cropping lasts as long as what is being cropped', () => {
  let now = selectionAfter(NOTHING, { clip: 'a' });
  now = selectionAfter(now, { crop: true });
  assert.equal(now.crop, true);
  assert.equal(selectionAfter(now, { clip: 'a' }), now, 'clicked again, it goes on');
  assert.equal(selectionAfter(now, { clip: 'b' }).crop, false);
  assert.equal(selectionAfter(now, (was) => ({ crop: !was.crop })).crop, false);
});

test('nothing changed is the very same selection, so nothing is drawn again', () => {
  const now = selectionAfter(NOTHING, { layer: 'a' });
  assert.equal(selectionAfter(now, { layer: 'a' }), now);
  assert.equal(selectionAfter(NOTHING, { clip: null }), NOTHING);
});

// ===== Layers =====

test('a caption is known by what it says; everything else by its name', () => {
  const caption = { kind: 'caption', name: 'Caption 1', el: { kind: 'boil', text: 'hello\nthere' } };
  assert.equal(layerLabel(caption), 'hello');
  assert.equal(layerLabel({ ...caption, el: { kind: 'boil', text: '' } }), 'Caption 1');
  assert.equal(canRename(caption), false);
  const music = { kind: 'music', name: 'Song', el: {} };
  assert.equal(layerLabel(music), 'Song');
  assert.equal(canRename(music), true);
});

test('everything in the Add menu is told apart by name and picture', () => {
  const items = ADD_GROUPS.flatMap((g) => g.items);
  assert.equal(new Set(items.map((i) => i.kind)).size, items.length);
  assert.equal(new Set(items.map((i) => i.name)).size, items.length);
  assert.equal(new Set(items.map((i) => i.glyph)).size, items.length);
  assert.equal(kindOf({ kind: 'sticker', el: { source: 'video' } }).name, 'Video Sticker');
  assert.equal(kindOf({ kind: 'dramatic', el: { mode: 'inverse' } }).name, 'Inverse Word');
});
