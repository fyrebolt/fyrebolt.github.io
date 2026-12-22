// A drag that ends where the page can't hear it.
//
//   node --test test/os-release.test.mjs
//
// One object stands in for the page and for the thing being dragged on it, which is
// all the difference there is to somebody listening from the top.

import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.PointerEvent = class extends Event {
  constructor(type, { bubbles, cancelable, ...rest }) {
    super(type, { bubbles, cancelable });
    Object.assign(this, rest);
  }
};
const { startWatchingReleases } = await import('../src/os/release.ts');

/** A page, and everything it was told that no mouse did. */
function watched() {
  const page = new EventTarget();
  const captured = new Set();
  page.hasPointerCapture = (id) => captured.has(id);
  page.releasePointerCapture = (id) => captured.delete(id);
  startWatchingReleases(page);
  const heard = [];
  let real = false;
  for (const type of ['pointerup', 'pointercancel']) {
    page.addEventListener(type, (e) => {
      if (!real) heard.push([type, e.clientX, e.clientY]);
    });
  }
  const send = (type, x, y, more = {}) => {
    const init = { cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 };
    const e = new PointerEvent(type, { ...init, clientX: x, clientY: y, ...more });
    real = type === 'pointerup' || type === 'pointercancel';
    page.dispatchEvent(e);
    real = false;
    return e;
  };
  const hold = () => {
    captured.add(1);
    send('gotpointercapture', 0, 0);
  };
  return { send, hold, heard, captured };
}

test('a drag that ends the ordinary way is left alone', () => {
  const { send, hold, heard } = watched();
  send('pointerdown', 100, 700);
  hold();
  send('pointermove', 100, 300);
  send('pointerup', 100, 300, { buttons: 0 });
  send('pointermove', 400, 400, { buttons: 0 });
  assert.deepEqual(heard, []);
});

test('a button that came up unheard ends the drag where it was last seen', () => {
  const { send, hold, heard, captured } = watched();
  send('pointerdown', 100, 700);
  hold();
  send('pointermove', 100, 300);
  send('pointermove', 620, 640, { buttons: 0 });
  assert.deepEqual(heard, [['pointerup', 100, 300]]);
  assert.equal(captured.size, 0, 'and the mouse is free again');
  send('pointermove', 630, 640, { buttons: 0 });
  assert.equal(heard.length, 1, 'once');
});

test('so does the next press, if that comes first', () => {
  const { send, hold, heard } = watched();
  send('pointerdown', 100, 700);
  hold();
  send('pointermove', 100, 300);
  send('pointerdown', 620, 640);
  assert.deepEqual(heard, [['pointerup', 100, 300]]);
});

test('as in the browser, it is held for as long as any button is down', () => {
  const { send, hold, heard } = watched();
  send('pointerdown', 100, 700);
  hold();
  send('pointermove', 100, 300, { buttons: 3 });
  send('pointermove', 100, 280, { buttons: 2 });
  assert.deepEqual(heard, []);
  send('pointermove', 400, 400, { buttons: 0 });
  assert.deepEqual(heard, [['pointerup', 100, 280]]);
});

test('a press that went nowhere was not a click', () => {
  const { send, hold, heard } = watched();
  send('pointerdown', 100, 700);
  hold();
  send('pointermove', 102, 699);
  send('pointermove', 500, 200, { buttons: 0 });
  assert.deepEqual(heard, [['pointercancel', 102, 699]]);
});

test('nor was one that nothing had taken hold of', () => {
  const { send, heard } = watched();
  send('pointerdown', 100, 700);
  send('pointermove', 100, 300);
  send('pointermove', 500, 200, { buttons: 0 });
  assert.deepEqual(heard, [['pointercancel', 100, 300]]);
});

test('no menu opens during a drag, and any other time they do', () => {
  const { send, hold } = watched();
  assert.equal(send('contextmenu', 10, 10).defaultPrevented, false);
  send('pointerdown', 100, 700);
  assert.equal(send('contextmenu', 100, 700).defaultPrevented, false, 'only a press so far');
  hold();
  send('pointermove', 100, 300);
  assert.equal(send('contextmenu', 100, 300).defaultPrevented, true);
  send('pointerup', 100, 300, { buttons: 0 });
  assert.equal(send('contextmenu', 100, 300).defaultPrevented, false);
});

test('fingers and pens are none of its business', () => {
  const { send, hold, heard } = watched();
  const finger = { pointerType: 'touch' };
  send('pointerdown', 100, 700, finger);
  hold();
  send('pointermove', 100, 300, { ...finger, buttons: 0 });
  assert.deepEqual(heard, []);
});
