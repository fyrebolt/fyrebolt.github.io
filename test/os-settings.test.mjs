// Tests for src/os/settings.ts: what Control Center and Settings change.
//
// These are read back from the visitor's own browser, where anything could have
// happened to them, before the page has drawn a thing. Whatever is in there, the
// iPad has to come on.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const stored = new Map();
const system = { dark: false, still: false };
globalThis.localStorage = {
  getItem: (k) => stored.get(k) ?? null,
  setItem: (k, v) => stored.set(k, String(v)),
};
globalThis.window = {
  matchMedia: (q) => ({ matches: q.includes('dark') ? system.dark : system.still }),
};

const {
  applySettings,
  DEFAULTS,
  DIMMEST,
  parseSettings,
  reducedMotion,
  resolvedTheme,
  setSettings,
  setSilent,
  settings,
  subscribeSettings,
  toggleDark,
} = await import('../src/os/settings.ts');

const reset = () => setSettings(DEFAULTS);

test('whatever is stored, the iPad comes on', () => {
  for (const raw of [null, '', '{', 'null', '7', '"dark"', '[]', '{}']) {
    assert.deepEqual(parseSettings(raw), DEFAULTS, String(raw));
  }
  const wrong = { theme: 'sepia', wallpaper: 4, brightness: 'full', volume: null, reduceMotion: 1 };
  assert.deepEqual(parseSettings(JSON.stringify(wrong)), DEFAULTS);
});

test('what was chosen is remembered', () => {
  const chosen = { theme: 'dark', wallpaper: 'dusk', brightness: 0.6, volume: 0.3, reduceMotion: true };
  assert.deepEqual(parseSettings(JSON.stringify(chosen)), { ...chosen, expanded: false });
});

test('it can’t be left too dark to see how to undo it', () => {
  assert.equal(parseSettings('{"brightness":0}').brightness, DIMMEST);
  assert.equal(parseSettings('{"brightness":-3}').brightness, DIMMEST);
  assert.equal(parseSettings('{"brightness":40,"volume":40}').brightness, 1);
  assert.equal(parseSettings('{"brightness":40,"volume":40}').volume, 1);
  assert.ok(DIMMEST > 0.1);
});

test('full screen is for now, not for next time', () => {
  setSettings({ expanded: true });
  assert.equal(settings().expanded, true);
  const raw = [...stored.values()].at(-1);
  assert.equal(parseSettings(raw).expanded, false);
  reset();
});

test('silent mode gives the volume back when it goes off', () => {
  setSettings({ volume: 0.35 });
  setSilent(true);
  assert.equal(settings().volume, 0);
  setSilent(true);
  setSilent(false);
  assert.equal(settings().volume, 0.35);
  // Turned all the way down by hand, there is still something to go back to.
  setSettings({ volume: 0 });
  setSilent(true);
  setSilent(false);
  assert.ok(settings().volume > 0);
  reset();
});

test('“automatic” is whatever the visitor’s own system is', () => {
  system.dark = true;
  assert.equal(resolvedTheme(), 'dark');
  setSettings({ theme: 'light' });
  assert.equal(resolvedTheme(), 'light');
  system.dark = false;
  setSettings({ theme: 'dark' });
  assert.equal(resolvedTheme(), 'dark');
  reset();
  assert.equal(resolvedTheme(), 'light');
});

test('switching back to what the visitor’s own system is follows it again', () => {
  toggleDark();
  assert.equal(settings().theme, 'dark');
  toggleDark();
  assert.equal(settings().theme, 'auto');
  system.dark = true;
  toggleDark();
  assert.equal(settings().theme, 'light');
  toggleDark();
  assert.equal(settings().theme, 'auto');
  system.dark = false;
  reset();
});

test('the page dissolves into another theme, and what was asked for last is what it gets', () => {
  // The browser takes a picture of the page before it lets anything change.
  const waiting = [];
  globalThis.document = {
    documentElement: { style: {} },
    startViewTransition(change) {
      waiting.push(change);
      return { ready: Promise.reject(new Error('cut short')), finished: Promise.resolve() };
    },
  };
  const picture = () => waiting.splice(0).forEach((change) => change());

  toggleDark();
  assert.equal(resolvedTheme(), 'light', 'not yet');
  picture();
  assert.equal(resolvedTheme(), 'dark');

  // Again before it has been taken: that is a change of mind, and not the same wish twice.
  toggleDark();
  toggleDark();
  picture();
  assert.equal(resolvedTheme(), 'dark');

  // Nothing asked for in the meantime is lost.
  setSettings({ theme: 'light' });
  setSettings({ volume: 0.2 });
  picture();
  assert.equal(resolvedTheme(), 'light');
  assert.equal(settings().volume, 0.2);

  // And nothing else has to wait for a picture.
  setSettings({ volume: 0.4 });
  assert.equal(waiting.length, 0);
  assert.equal(settings().volume, 0.4);

  delete globalThis.document;
  reset();
});

test('another theme doesn’t set off every button’s own transition', () => {
  globalThis.CSSTransition = class {
    cancelled = false;
    cancel() {
      this.cancelled = true;
    }
  };
  const pressed = new CSSTransition(); // By a finger, a moment ago.
  const row = new CSSTransition();
  const spinner = { cancel: () => assert.fail('not a transition') };
  const running = [pressed];
  const dataset = new Proxy(
    { theme: 'light' },
    { set: (d, k, v) => (k === 'theme' && running.push(row, spinner), Reflect.set(d, k, v)) },
  );
  globalThis.document = { documentElement: { dataset }, getAnimations: () => [...running] };

  applySettings();
  assert.equal(running.length, 1, 'still light: nothing to do');
  system.dark = true;
  applySettings();
  assert.equal(dataset.theme, 'dark');
  assert.equal(row.cancelled, true);
  assert.equal(pressed.cancelled, false);

  system.dark = false;
  delete globalThis.document;
  delete globalThis.CSSTransition;
});

test('either switch for less motion is enough', () => {
  assert.equal(reducedMotion(), false);
  system.still = true;
  assert.equal(reducedMotion(), true);
  system.still = false;
  setSettings({ reduceMotion: true });
  assert.equal(reducedMotion(), true);
  reset();
});

test('everyone who asked is told of a change, and nobody who stopped', () => {
  let told = 0;
  const stop = subscribeSettings(() => told++);
  setSettings({ volume: 0.5 });
  stop();
  reset();
  assert.equal(told, 1);
});
