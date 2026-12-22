// Tests for src/os/spring.ts and src/os/gesture.ts: what makes a swipe feel as if
// it has hold of something, and how the iPad decides what one meant.
//
// None of this can be judged from a screenshot, and all of it is easy to break
// without noticing: a spring that is only right at 60 frames a second feels fine
// on the machine it was written on and wrong on an iPad.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CLOSE, FrameClock, OPEN, SETTLE, Spring, TRACK } from '../src/os/spring.ts';
import {
  heading,
  letGo,
  project,
  resolvePan,
  rubberband,
  VelocityTracker,
} from '../src/os/gesture.ts';

const PRESETS = { TRACK, OPEN, CLOSE, SETTLE };
const near = (got, want, within, what) =>
  assert.ok(Math.abs(got - want) <= within, `${what}: ${got}, not ${want}`);

const spring = (params, { from = 0, to = 100, velocity } = {}) => {
  const s = new Spring(from);
  s.to(to, params, velocity);
  return s;
};

const run = (s, seconds, fps = 120) => {
  const path = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    s.step(1 / fps);
    path.push(s.value);
  }
  return path;
};

// ===== Springs =====

test('a spring gets where it is going, and stops exactly there', () => {
  for (const [name, params] of Object.entries(PRESETS)) {
    const s = spring(params);
    assert.ok(!s.settled, `${name}: hasn’t left yet`);
    run(s, 2);
    assert.ok(s.settled, `${name}: still moving after two seconds`);
    assert.equal(s.value, 100, name);
  }
});

test('it takes the same path at any frame rate', () => {
  for (const [name, params] of Object.entries(PRESETS)) {
    const reference = spring(params, { velocity: -300 });
    reference.step(0.1);
    for (const fps of [30, 60, 120, 240, 1000]) {
      const s = spring(params, { velocity: -300 });
      run(s, 0.1, fps);
      near(s.value, reference.value, 1e-6, `${name} at ${fps}`);
      near(s.velocity, reference.velocity, 1e-5, `${name} at ${fps}, speed`);
    }
    // And when they are all different lengths, which is what really happens.
    const uneven = spring(params, { velocity: -300 });
    for (const dt of [0.004, 0.031, 0.0005, 0.0345, 0.03]) uneven.step(dt);
    near(uneven.value, reference.value, 1e-6, `${name}, unevenly`);
  }
});

test('a tab that was asleep for a while doesn’t send anything flying', () => {
  for (const params of Object.values(PRESETS)) {
    const s = spring(params, { velocity: 9000 });
    s.step(30);
    assert.equal(s.value, 100);
  }
});

test('sent somewhere else halfway, it curves round at the speed it had', () => {
  const s = spring(OPEN);
  run(s, 0.1);
  const { value, velocity } = s;
  assert.ok(velocity > 0);
  s.to(-50, CLOSE);
  assert.equal(s.velocity, velocity, 'the speed survives');
  s.step(1 / 120);
  assert.ok(s.value > value, 'so for a moment it carries on the way it was going');
  run(s, 2);
  assert.equal(s.value, -50);
});

test('what follows a finger never overshoots; an app opening does, a little', () => {
  assert.ok(Math.max(...run(spring(TRACK), 1)) <= 100);
  const furthest = Math.max(...run(spring(OPEN), 1));
  assert.ok(furthest > 100 && furthest < 104, `${furthest}`);
});

// ===== Keeping time =====

/** The steps taken for frames this many ms apart. */
const steps = (...gaps) => {
  const clock = new FrameClock();
  let now = 5000;
  return [clock.tick(now), ...gaps.map((ms) => clock.tick((now += ms)))].map((s) => Math.round(s * 1000));
};

test('frames that come on time are taken as they come', () => {
  assert.deepEqual(steps(16, 17, 8, 8, 33), [17, 16, 17, 8, 8, 33]);
});

test('one late frame is waited for, not skipped over', () => {
  // An app starting up holds everything for a moment. The window it is in should
  // go on growing from where it was, not turn up nearly full size.
  assert.deepEqual(steps(16, 180, 16, 16), [17, 16, 34, 16, 16]);
  assert.deepEqual(steps(16, 180, 90, 16), [17, 16, 34, 34, 16], 'nor two');
});

test('where every frame is late, they count in full', () => {
  // Or a slow computer would have everything in slow motion as well.
  const slow = steps(...Array(12).fill(80));
  assert.deepEqual(slow.slice(3), Array(10).fill(80));
  assert.equal(Math.max(...steps(...Array(8).fill(2000))), 250, 'up to a point');
});

test('after a rest it starts from the beginning', () => {
  const clock = new FrameClock();
  for (let t = 0; t < 1000; t += 80) clock.tick(t);
  clock.reset();
  near(clock.tick(90000), 1 / 60, 1e-9, 's');
});

// ===== Speed =====

test('speed is that of the last few moments, not of the whole drag', () => {
  const v = new VelocityTracker();
  let t = 0;
  let y = 0;
  for (; t <= 600; t += 10) v.add(0, (y += 0.5), t);
  for (; t <= 720; t += 10) v.add(0, (y += 12), t);
  near(v.at(t - 10).y, 1200, 60, 'px/s');
});

test('a finger that stopped before it let go has no speed', () => {
  const v = new VelocityTracker();
  for (let t = 0; t <= 100; t += 10) v.add(t * 2, 0, t);
  assert.ok(v.at(100).x > 1500);
  assert.deepEqual(v.at(300), { x: 0, y: 0 });
});

test('one event is not enough to have a speed', () => {
  const v = new VelocityTracker();
  assert.deepEqual(v.at(0), { x: 0, y: 0 });
  v.add(40, 40, 0);
  assert.deepEqual(v.at(1), { x: 0, y: 0 });
  // Two at the very same moment would otherwise be infinitely fast.
  v.add(90, 90, 0);
  assert.deepEqual(v.at(1), { x: 0, y: 0 });
});

// ===== Letting go =====

test('something thrown goes the way it was thrown, however short the throw', () => {
  assert.equal(letGo(0.04, 900), 1);
  assert.equal(letGo(0.96, -900), 0);
  assert.equal(letGo(0.7, -900), 0, 'even from nearer the other end');
});

test('something let go of slowly goes to the nearer end', () => {
  assert.equal(letGo(0.4, 0), 0);
  assert.equal(letGo(0.6, 0), 1);
  assert.equal(letGo(0.4, 120), 0, 'a little speed isn’t a throw');
  assert.equal(letGo(0.6, -120), 1);
});

// ===== What a swipe on the Home bar meant =====

const IPAD = { width: 1180, height: 820 };
const PHONE = { width: 393, height: 852 };
const still = { dx: 0, up: 0, vx: 0, vUp: 0 };

test('swipes on the Home bar mean what they mean on an iPad', () => {
  const cases = [
    ['a quick flick up', { up: 90, vUp: 1500 }, 'home'],
    ['a long, slow one, nearly to the top', { up: 620, vUp: 60 }, 'home'],
    ['up, and then a pause', { up: 260 }, 'switcher'],
    ['up, and then most of the way back', { up: 300, vUp: -700 }, 'cancel'],
    ['up to the top, sinking a little as it stops', { up: 760, vUp: -400 }, 'home'],
    ['halfway up, sinking a little as it stops', { up: 400, vUp: -200 }, 'switcher'],
    ['up to the top, and halfway back', { up: 760, vUp: -900 }, 'switcher'],
    ['up to the top, and thrown back down', { up: 760, vUp: -2400 }, 'cancel'],
    ['hardly at all', { up: 5 }, 'cancel'],
    ['along it, to the right', { dx: 420, up: 12 }, 'previous'],
    ['along it, to the left', { dx: -420, up: 12 }, 'next'],
    ['a flick to the right', { dx: 110, up: 4, vx: 2200 }, 'previous'],
    ['a flick to the left', { dx: -110, up: 4, vx: -2200 }, 'next'],
    ['a short one', { dx: 40, up: 3, vx: 1000 }, 'previous'],
    ['a short one to the left', { dx: -40, up: 3, vx: -1000 }, 'next'],
    ['a long way across, and flicked back', { dx: 420, up: 6, vx: -900 }, 'cancel'],
    ['a nudge to the right', { dx: 20, up: 2, vx: 60 }, 'cancel'],
    ['up and across, fast', { dx: 200, up: 260, vx: 900, vUp: 1600 }, 'home'],
  ];
  for (const [name, pan, want] of cases) {
    for (const screen of [IPAD, PHONE]) {
      assert.equal(resolvePan({ ...still, ...pan, ...screen }), want, `${name}, ${screen.width} wide`);
    }
  }
});

test('letting go lower down, or faster on the way down, never ends higher up', () => {
  const rank = { cancel: 0, switcher: 1, home: 2 };
  for (const screen of [IPAD, PHONE]) {
    const at = (up, vUp) => rank[resolvePan({ ...still, up, vUp, ...screen })];
    for (let up = 0; up <= screen.height; up += 20) {
      for (let vUp = 0; vUp >= -3000; vUp -= 100) {
        assert.ok(at(up, vUp) <= at(up + 20, vUp), `${up} up at ${vUp}, against 20 more`);
        assert.ok(at(up, vUp - 100) <= at(up, vUp), `${up} up at ${vUp}, against 100 faster`);
      }
    }
    assert.equal(at(screen.height, 0), rank.home, 'all the way up');
  }
});

test('being thrown up adds nothing to how far up it was', () => {
  assert.equal(heading(300, 0), 300);
  assert.equal(heading(300, 1500), 300);
  assert.ok(heading(300, -100) < 300 && heading(300, -100) > heading(300, -200));
});

// ===== Coasting and edges =====

test('a flick carries on, further the faster it was', () => {
  assert.equal(project(0), 0);
  assert.ok(project(2000) > 2 * project(900));
  assert.equal(project(-800), -project(800));
});

test('past the edge things follow less and less, and never all the way', () => {
  let was = 0;
  let step = Infinity;
  for (let over = 40; over <= 4000; over += 40) {
    const moved = rubberband(over, 800);
    assert.ok(moved > was && moved < Math.min(over, 800), `${over} → ${moved}`);
    assert.ok(moved - was < step, 'each bit counts for less than the one before');
    step = moved - was;
    was = moved;
  }
  assert.equal(rubberband(-300, 800), -rubberband(300, 800));
  assert.equal(rubberband(300, 0), 0, 'nothing to stretch');
});
