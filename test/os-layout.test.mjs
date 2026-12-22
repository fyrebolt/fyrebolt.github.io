// Tests for src/os/layout.ts: how big the iPad is, and where its windows go.
//
// A browser window is any shape at all, so this goes over a lot of them and asks
// for the few things that have to be true of every one.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { deviceMetrics, dragRect, NO_INSETS, switcherLayout } from '../src/os/layout.ts';
import { homeGrid } from '../src/home/layout.ts';

const DESKTOPS = [
  [1024, 700],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
  [1200, 1600],
];
const NOTCHED = { top: 0, right: 59, bottom: 21, left: 59 };

test('the iPad is iPad-shaped, and all of it is in the window', () => {
  for (const [w, h] of DESKTOPS) {
    const m = deviceMetrics(w, h);
    const name = `${w}×${h}`;
    assert.equal(m.mode, 'frame', name);
    assert.ok(m.width + 2 * m.bezel < w && m.height + 2 * m.bezel < h, `${name}: runs off it`);
    const [long, short] = m.landscape ? [m.width, m.height] : [m.height, m.width];
    assert.ok(Math.abs(long / short - 1210 / 834) < 0.01, `${name}: ${long}×${short}`);
    assert.equal(m.landscape, w >= h, `${name}: turned the way the window is`);
  }
});

test('where a frame would be most of what you see, there isn’t one', () => {
  for (const [w, h, compact] of [
    [390, 844, true],
    [844, 390, true],
    [570, 740, false],
    [760, 560, false],
  ]) {
    const m = deviceMetrics(w, h);
    assert.deepEqual([m.mode, m.width, m.height, m.compact], ['bleed', w, h, compact], `${w}×${h}`);
  }
});

test('on a real tablet the screen is the screen', () => {
  const m = deviceMetrics(1180, 820, { bleed: true });
  assert.deepEqual([m.mode, m.width, m.height, m.bezel], ['bleed', 1180, 820, 0]);
  assert.equal(m.compact, false);
  assert.ok(Math.abs(m.u - 1180 / 1210) < 0.01, 'and a point is a point');
});

test('a camera in the way counts only when the screen goes that far', () => {
  assert.deepEqual(deviceMetrics(852, 393, { bleed: true, safe: NOTCHED }).safe, NOTCHED);
  assert.deepEqual(deviceMetrics(1440, 900, { safe: NOTCHED }).safe, NO_INSETS);
});

test('icons keep clear of the camera and the real Home bar', () => {
  for (const [w, h, safe] of [
    [852, 393, NOTCHED],
    [393, 852, { top: 59, right: 0, bottom: 34, left: 0 }],
    [1180, 820, { top: 24, right: 0, bottom: 20, left: 0 }],
  ]) {
    const m = deviceMetrics(w, h, { bleed: true, safe });
    const common = { width: w, height: h, u: m.u, compact: m.compact, status: safe.top };
    const g = homeGrid({ ...common, safe });
    const name = `${w}×${h}`;
    assert.ok(g.left >= safe.left && g.left + g.cols * g.pitchX <= w - safe.right + 0.5, name);
    assert.ok(g.top >= safe.top, name);
    const plain = homeGrid(common);
    if (safe.bottom > 9 * m.u) {
      assert.ok(
        g.top + g.rows * g.pitchY < plain.top + plain.rows * plain.pitchY + 0.5,
        `${name}: made room below`,
      );
    }
  }
});

// ===== The App Switcher =====

const SCREENS = [
  [1111, 766, false],
  [766, 1111, false],
  [1420, 979, false],
  [393, 852, true],
  [852, 393, true],
];

const eachSwitcher = (fn) => {
  for (const [w, h, compact] of SCREENS) {
    for (let n = 1; n <= 12; n++) {
      fn(switcherLayout(n, w, h, compact), { n, w, h, name: `${n} on ${w}×${h}` });
    }
  }
};

test('no two cards overlap, and there is one for everything that is open', () => {
  eachSwitcher(({ slots }, { n, name }) => {
    assert.equal(slots.length, n, name);
    slots.forEach((a, i) => {
      for (const b of slots.slice(i + 1)) {
        const apart = Math.abs(a.cx - b.cx) >= a.w || Math.abs(a.cy - b.cy) >= a.h;
        assert.ok(apart, `${name}: ${i} is under another`);
      }
    });
  });
});

test('the newest is there to begin with, and the oldest can be scrolled to', () => {
  eachSwitcher(({ slots, maxScroll }, { w, name }) => {
    const newest = slots.at(-1);
    assert.equal(newest.cx, Math.max(...slots.map((s) => s.cx)), `${name}: newest at the right`);
    assert.ok(newest.cx + newest.w / 2 <= w, `${name}: and all of it on the screen`);
    const leftmost = Math.min(...slots.map((s) => s.cx - s.w / 2));
    assert.ok(leftmost + maxScroll >= 0, `${name}: the oldest never comes into view`);
  });
});

test('cards are the shape of the screen they are pictures of', () => {
  eachSwitcher(({ slots }, { w, h, name }) => {
    for (const s of slots) assert.ok(Math.abs(s.w / s.h - w / h) < 1e-9, name);
  });
});

test('nothing open is an empty switcher, not a crash', () => {
  assert.deepEqual(switcherLayout(0, 1111, 766, false).slots, []);
});

// ===== Holding an app by the Home bar =====

test('picked up but not moved, an app is where it was', () => {
  const r = dragRect(0, 700, 700, 1111, 766, 28);
  assert.deepEqual(r, { cx: 1111 / 2, cy: 766 / 2, w: 1111, h: 766, r: 28 });
});

test('the part of it that was grabbed stays under the finger', () => {
  for (const x0 of [300, 555, 900]) {
    for (const [up, dx] of [[40, 0], [200, -120], [500, 260]]) {
      const r = dragRect(up, x0 + dx, x0, 1111, 766, 28);
      const grabbed = r.cx + (x0 - 1111 / 2) * (r.w / 1111);
      assert.ok(Math.abs(grabbed - (x0 + dx)) < 1e-9, `${x0} up ${up}: ${grabbed}`);
    }
  }
});

test('it gets smaller all the way up, and never disappears', () => {
  let was = Infinity;
  for (let up = 0; up <= 766; up += 20) {
    const { w, h } = dragRect(up, 555, 555, 1111, 766, 28);
    assert.ok(w < was && w > 300 && Math.abs(w / h - 1111 / 766) < 1e-9, `${up}: ${w}`);
    was = w;
  }
});

test('the screen begins on a whole pixel, whatever the window and the display', () => {
  for (const [w, h] of [...DESKTOPS, [1536, 730], [1455, 817], [1903, 969], [1366, 768]]) {
    for (const dpr of [1, 1.25, 1.5, 2]) {
      const { width, height } = deviceMetrics(w, h, { px: 1 / dpr });
      for (const [room, size] of [[w, width], [h, height]]) {
        const from = ((room - size) / 2) * dpr;
        assert.ok(Math.abs(from - Math.round(from)) < 1e-6, `${w}×${h} at ${dpr}×: begins at ${from}`);
      }
    }
  }
});
