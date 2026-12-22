// Tests for src/home/layout.ts — how the Home Screen decides what goes where.
//
// The bug these exist to prevent is a specific one: the home screen used to lay
// out every app in one block and let the result run off the bottom of the iPad,
// taking the Dock with it. Nothing scrolled, so those apps were simply
// unreachable on a short window. So what's worth asserting is that the grid
// never claims more room than the display has, on any display, and that flowing
// things into pages keeps every one of them exactly once.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { deviceMetrics } from '../src/os/layout.ts';
import { flow, homeGrid, PAGE_BREAK } from '../src/home/layout.ts';

// Browser windows: desktops, a laptop, iPads both ways up, phones, and a few
// deliberately mean ones.
const WINDOWS = [
  [2560, 1440],
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [1180, 820],
  [820, 1180],
  [1024, 600],
  [600, 900],
  [430, 932],
  [393, 660],
  [360, 560],
  [320, 480],
  [844, 390],
  [667, 330],
];

const gridFor = (w, h, bleed = false) => {
  const m = deviceMetrics(w, h, { bleed });
  const status = m.compact ? 0 : 32 * m.u;
  return { m, g: homeGrid({ width: m.width, height: m.height, u: m.u, compact: m.compact, status }) };
};

const eachWindow = (fn) => {
  for (const [w, h] of WINDOWS) {
    for (const bleed of [false, true]) fn(gridFor(w, h, bleed), `${w}x${h}${bleed ? ' bleed' : ''}`);
  }
};

test('the grid stays on the display, clear of the Dock', () => {
  eachWindow(({ m, g }, name) => {
    assert.ok(g.left >= 0 && g.top >= 0, `${name}: starts off-screen`);
    assert.ok(
      g.left + g.cols * g.pitchX <= m.width + 0.5,
      `${name}: ${g.cols} columns are wider than ${m.width}px`,
    );
    const bottom = g.top + g.rows * g.pitchY;
    const dock = m.compact ? 96 * m.u : 114 * m.u;
    assert.ok(
      g.rows === 1 || bottom <= m.height - dock + 0.5,
      `${name}: the grid ends at ${bottom.toFixed(0)}, under the Dock`,
    );
  });
});

test('icons fit in their cells with room for a label', () => {
  eachWindow(({ g }, name) => {
    assert.ok(g.icon < g.pitchX, `${name}: icons touch sideways`);
    if (g.rows > 1) assert.ok(g.icon * 1.2 < g.pitchY, `${name}: no room for labels`);
  });
});

test('widgets are never inside out', () => {
  eachWindow(({ g }, name) => {
    assert.ok(g.pitchX * 2 - g.insetX > 0 && g.pitchY * 2 - g.insetY > 0, name);
  });
});

test('an iPad is six by four, or four by six on its side', () => {
  const wide = gridFor(1440, 900).g;
  assert.deepEqual([wide.cols, wide.rows], [6, 4]);
  const tall = gridFor(900, 1300).g;
  assert.deepEqual([tall.cols, tall.rows], [4, 6]);
});

const one = () => ({ w: 1, h: 1 });

test('flowing keeps every item, once, in order', () => {
  const items = Array.from({ length: 31 }, (_, i) => i);
  for (const [cols, rows] of [[6, 4], [4, 6], [4, 5], [2, 1], [1, 1]]) {
    const pages = flow(items, one, cols, rows);
    assert.deepEqual(pages.flat().map((p) => p.item), items, `${cols}x${rows}`);
    assert.equal(pages.length, Math.ceil(items.length / (cols * rows)));
  }
});

test('nothing overlaps and nothing hangs off the page', () => {
  const items = [
    { w: 2, h: 1 }, one(), one(), { w: 2, h: 2 }, { w: 2, h: 1 }, { w: 2, h: 1 },
    ...Array.from({ length: 9 }, one), { w: 4, h: 4 }, one(), { w: 9, h: 9 },
  ];
  for (const [cols, rows] of [[6, 4], [4, 6], [4, 3], [1, 1]]) {
    const pages = flow(items, (s) => s, cols, rows);
    assert.equal(pages.flat().length, items.length);
    for (const page of pages) {
      const seen = new Set();
      for (const p of page) {
        assert.ok(p.col + p.w <= cols && p.row + p.h <= rows, 'hangs off the page');
        for (let y = 0; y < p.h; y++) {
          for (let x = 0; x < p.w; x++) {
            const cell = `${p.col + x},${p.row + y}`;
            assert.ok(!seen.has(cell), `two things at ${cell}`);
            seen.add(cell);
          }
        }
      }
    }
  }
});

test('the first page of an iPad holds every widget and every app', () => {
  const widgets = [{ w: 2, h: 1 }, one(), one(), { w: 2, h: 2 }, { w: 2, h: 1 }, { w: 2, h: 1 }];
  const items = [...widgets, ...Array.from({ length: 9 }, one)];
  assert.equal(flow(items, (s) => s, 6, 4).length, 1, 'landscape');
  assert.equal(flow(items, (s) => s, 4, 6).length, 1, 'portrait');
});

test('a page break starts a page, but never leaves an empty one', () => {
  const pages = flow([PAGE_BREAK, 'a', 'b', PAGE_BREAK, PAGE_BREAK, 'c', PAGE_BREAK], one, 4, 4);
  assert.deepEqual(pages.map((p) => p.map((x) => x.item)), [['a', 'b'], ['c']]);
  assert.deepEqual(flow([], one, 4, 4), [[]]);
});

test('everything lands on a whole pixel', () => {
  const off = (n) => Math.abs(n - Math.round(n));
  for (const px of [1, 0.8, 0.5, 1 / 3]) {
    for (const [w, h] of WINDOWS) {
      const m = deviceMetrics(w, h, { px });
      const g = homeGrid({ width: m.width, height: m.height, u: m.u, compact: m.compact, status: 29, px });
      const name = `${w}x${h} at ${(1 / px).toFixed(2)}x`;
      const places = {
        'the grid': [g.left, g.top],
        'an icon': [(g.pitchX - g.icon) / 2, (g.pitchY - g.icon) / 2, g.icon],
        'a widget': [g.insetX / 2, g.insetY / 2, 2 * g.pitchX - g.insetX, 2 * g.pitchY - g.insetY],
      };
      for (const [what, all] of Object.entries(places)) {
        for (const n of all) assert.ok(off(n / px) < 1e-6, `${name}: ${what} is at ${n / px}`);
      }
    }
  }
});
