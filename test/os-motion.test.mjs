// Tests for src/os/spring.ts and src/os/gesture.ts: what makes a swipe feel as if
// it has hold of something, and how the iPad decides what one meant.
//
// None of this can be judged from a screenshot, and all of it is easy to break
// without noticing: a spring that is only right at 60 frames a second feels fine
// on the machine it was written on and wrong on an iPad.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CLOSE, OPEN, SETTLE, Spring, TRACK } from '../src/os/spring.ts';
import { project, resolvePan, rubberband, VelocityTracker } from '../src/os/gesture.ts';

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
    ['hardly at all', { up: 5 }, 'cancel'],
    ['along it, to the right', { dx: 420, up: 12 }, 'previous'],
    ['along it, to the left', { dx: -420, up: 12 }, 'next'],
    ['a flick to the right', { dx: 110, up: 4, vx: 2200 }, 'previous'],
    ['a flick to the left', { dx: -110, up: 4, vx: -2200 }, 'next'],
    ['a nudge to the right', { dx: 20, up: 2, vx: 60 }, 'cancel'],
    ['up and across, fast', { dx: 200, up: 260, vx: 900, vUp: 1600 }, 'home'],
  ];
  for (const [name, pan, want] of cases) {
    for (const screen of [IPAD, PHONE]) {
      assert.equal(resolvePan({ ...still, ...pan, ...screen }), want, `${name}, ${screen.width} wide`);
    }
  }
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
