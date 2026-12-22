// Tests for src/os/router.ts: addresses, and what Back does.
//
// The rule that matters is that Back always goes somewhere, and that an app's own
// Back button never leaves the app. Both depend on what is already in the
// browser's history, so these keep a small one of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { APPS } from '../src/os/apps.ts';
import {
  appForPath,
  currentUrl,
  navigate,
  navigateInto,
  navigateUp,
  normalizePath,
  onNavigate,
} from '../src/os/router.ts';

/** A browser that has just been opened at `url`. */
function arrive(url) {
  const entries = [{ url, state: null }];
  let at = 0;
  globalThis.window = {
    get location() {
      return new URL(entries[at].url, 'http://ipad.test');
    },
    history: {
      get state() {
        return entries[at].state;
      },
      pushState(state, _, to) {
        entries.splice(at + 1, Infinity, { url: to, state });
        at++;
      },
      replaceState(state, _, to) {
        entries[at] = { url: to, state };
      },
      back() {
        at = Math.max(0, at - 1);
      },
    },
  };
  return { trail: () => entries.slice(0, at + 1).map((e) => e.url) };
}

test('there is more than one way to write an address', () => {
  for (const path of ['/game', '/game/', '/game//', '/game/index.html']) {
    assert.equal(normalizePath(path), '/game/', path);
    assert.equal(appForPath(path)?.id, 'game', path);
  }
  for (const path of ['/', '/index.html', '']) {
    assert.equal(normalizePath(path), '/', path);
    assert.equal(appForPath(path), null, `${path} is the Home Screen`);
  }
  assert.equal(appForPath('/nowhere/'), null);
});

test('every app is at its own address and nobody else’s', () => {
  for (const app of APPS) assert.equal(appForPath(app.route), app);
  assert.equal(new Set(APPS.map((a) => a.route)).size, APPS.length);
});

test('going where you already are is not a step', () => {
  const { trail } = arrive('/');
  navigate('/about/');
  navigate('/about/');
  assert.deepEqual(trail(), ['/', '/about/']);
  navigate('/about/#skills');
  assert.deepEqual(trail(), ['/', '/about/', '/about/#skills']);
  assert.equal(currentUrl(), '/about/#skills');
});

test('an app’s Back is the browser’s, when that is where it came from', () => {
  const { trail } = arrive('/');
  navigate('/appstore/');
  navigateInto('/appstore/#drift');
  navigateUp('/appstore/');
  assert.deepEqual(trail(), ['/', '/appstore/']);
});

test('on a page somebody was sent a link to, it still doesn’t leave the app', () => {
  const { trail } = arrive('/appstore/#drift');
  navigateUp('/appstore/');
  assert.deepEqual(trail(), ['/appstore/']);
});

test('nor when what came before is some other page', () => {
  const { trail } = arrive('/settings/#display');
  navigateInto('/instagram/#data');
  navigateUp('/instagram/');
  assert.deepEqual(trail(), ['/settings/#display', '/instagram/']);
});

test('everyone listening hears about it, until they stop', () => {
  arrive('/');
  const heard = [];
  const stop = onNavigate(() => heard.push(currentUrl()));
  navigate('/game/');
  navigate('/feed/', { replace: true });
  stop();
  navigate('/');
  assert.deepEqual(heard, ['/game/', '/feed/']);
});
