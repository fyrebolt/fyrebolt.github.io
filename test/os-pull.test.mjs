// Tests for src/os/pull.ts — the movement behind Control Center and Search. A
// browser is only needed for the drawing, so a clock and a style stand in.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

let frames = [];
let now = 0;
globalThis.requestAnimationFrame = (f) => frames.push(f);
globalThis.cancelAnimationFrame = () => {
  frames = [];
};
globalThis.document = { visibilityState: 'visible' };

const { Pull } = await import('../src/os/pull.ts');

/** Draw `n` frames, or as many as are asked for. */
const run = (n = Infinity) => {
  for (let i = 0; i < n && frames.length; i++) {
    const [f, ...rest] = frames;
    frames = rest;
    now += 1000 / 60;
    f(now);
  }
};
const panel = () => {
  const vars = {};
  return {
    style: { visibility: '', setProperty: (k, v) => (vars[k] = Number(v)) },
    get p() {
      return vars['--p'];
    },
  };
};

beforeEach(() => {
  frames = [];
  document.visibilityState = 'visible';
});

test('it goes all the way in and all the way out, and stops drawing when it gets there', () => {
  const pull = new Pull();
  const el = panel();
  pull.attach(el);
  assert.equal(el.style.visibility, 'hidden');
  pull.to(true);
  run(600);
  assert.equal(el.p, 1);
  assert.equal(frames.length, 0);
  pull.to(false);
  run(600);
  assert.equal(el.p, 0);
  assert.equal(el.style.visibility, 'hidden');
  assert.equal(frames.length, 0);
});

test('asked for again in the last moments of closing, it can be seen at once', () => {
  // Whatever opened it gives the field in it the keyboard straight away, and a
  // hidden field can't have it: the first few letters would be lost.
  const pull = new Pull();
  const el = panel();
  pull.attach(el);
  pull.to(true);
  run();
  pull.to(false);
  let caught = 0;
  while (frames.length) {
    run(1);
    if (el.style.visibility !== 'hidden' || !frames.length) continue;
    caught++;
    pull.to(true);
    assert.equal(el.style.visibility, 'visible');
    pull.to(false);
  }
  assert.ok(caught > 0, 'there is such a moment');
});

test('a press that hardly moves is a tap', () => {
  const pull = new Pull();
  pull.attach(panel());
  pull.start(10, 0);
  assert.equal(pull.move(13, 16), false);
  assert.equal(pull.end(30), 'tap');
});

test('it knows when something has hold of it', () => {
  const pull = new Pull();
  pull.attach(panel());
  assert.equal(pull.held, false);
  pull.start(0, 0);
  assert.equal(pull.held, false, 'pressed, but not pulled yet');
  pull.move(20, 16);
  assert.equal(pull.held, true);
  pull.end(32);
  assert.equal(pull.held, false);
  pull.start(0, 100, true);
  assert.equal(pull.held, true, 'already known to be a pull');
  pull.cancel();
  assert.equal(pull.held, false);
});

test('a finger is followed, and one that goes too far is held back', () => {
  const pull = new Pull();
  const el = panel();
  pull.attach(el);
  pull.distance = 100;
  pull.start(0, 0, true);
  pull.move(50, 16);
  run(60);
  assert.ok(Math.abs(el.p - 0.5) < 0.01);
  pull.move(400, 32);
  run(120);
  assert.ok(el.p > 1 && el.p < 1.35, `stretched to ${el.p}`);
});

test('letting go sends it where it was heading, not where it is', () => {
  const throwIt = (from, to, ms) => {
    const pull = new Pull();
    pull.attach(panel());
    pull.distance = 200;
    if (from > to) {
      pull.to(true);
      run();
    }
    pull.start(from, 0, true);
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      pull.move(from + ((to - from) * i) / steps, (ms * i) / steps);
      run(1);
    }
    return pull.end(ms);
  };
  assert.equal(throwIt(0, 60, 60), 'open', 'a short flick down');
  assert.equal(throwIt(0, 60, 1600), 'shut', 'the same distance, slowly');
  assert.equal(throwIt(200, 140, 60), 'shut', 'a short flick up');
  assert.equal(throwIt(200, 150, 1600), 'open', 'nudged up a little');
});

test('it is judged by where the finger was, not by what has been drawn', () => {
  // A slow computer can be most of the way through a pull before it has managed
  // to draw any of it.
  const pull = new Pull();
  const el = panel();
  pull.attach(el);
  pull.distance = 200;
  pull.start(0, 0, true);
  for (let t = 100; t <= 900; t += 100) pull.move((150 * t) / 900, t);
  assert.ok(el.p < 0.01, 'nothing to see yet');
  assert.equal(pull.end(960), 'open');
});

test('a tap that slips isn’t a flick', () => {
  const pull = new Pull();
  pull.attach(panel());
  pull.distance = 200;
  pull.start(0, 0);
  pull.move(8, 10);
  pull.move(16, 20);
  assert.equal(pull.end(24), 'shut');
});

test('with the tab in the background it is simply there', () => {
  const pull = new Pull();
  const el = panel();
  pull.attach(el);
  document.visibilityState = 'hidden';
  pull.to(true);
  assert.equal(el.p, 1);
  assert.equal(frames.length, 0);
});

test('whoever is following is told how far down it is', () => {
  const pull = new Pull();
  const seen = [];
  pull.attach(panel(), (p) => seen.push(p));
  pull.to(true);
  run();
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 1);
});
