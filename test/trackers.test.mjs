// Tests for what the Instagram and LinkedIn trackers draw: the numbers along the
// edges of a chart, the letters that stand in for a face, and which readings and
// days are shown at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { initials, ordinal } from '../src/tracker/names.ts';
import { nearest, timeTicks, valueTicks } from '../src/tracker/ticks.ts';
import { buildDayActivity, filterRange } from '../src/instagram/data.ts';
import { viewsPerDay } from '../src/linkedin/data.ts';

const DAY = 86_400_000;
/** Noon somewhere, on whatever day it is there. */
const noon = (y, m, d) => new Date(y, m - 1, d, 12).toISOString();

// ===== Along the side =====

test('a chart’s rules enclose what is on it, a round number apart', () => {
  for (const [min, max] of [[0, 3], [588, 1022], [1019, 1022], [7, 7], [12, 98_431], [999, 1001]]) {
    const ticks = valueTicks(min, max);
    const name = `${min}–${max}: ${ticks.join(' ')}`;
    assert.ok(ticks.length >= 2 && ticks.length <= 5, name);
    assert.ok(ticks[0] <= min && ticks.at(-1) >= max, name);
    const step = ticks[1] - ticks[0];
    assert.match(String(step), /^(1|2|25?|5)0*$/, name);
    assert.ok(ticks.every((t, i) => t === ticks[0] + i * step), name);
  }
});

test('a line that never moves runs through the middle', () => {
  assert.deepEqual(valueTicks(40, 40), [39, 40, 41]);
});

// ===== Along the bottom =====

test('dates are marked where people think of them as beginning', () => {
  const from = new Date(2023, 9, 17, 15, 20).getTime();
  for (const days of [3, 9, 30, 91, 200, 400, 1100, 4000]) {
    for (const most of [3, 5, 8]) {
      const ticks = timeTicks(from, from + days * DAY, most);
      const name = `${days} days, at most ${most}`;
      assert.ok(ticks.length >= 1 && ticks.length <= most, `${name}: ${ticks.length}`);
      ticks.forEach(({ t, label }, i) => {
        const d = new Date(t);
        assert.ok(t >= from && t <= from + days * DAY, `${name}: ${label} is off the chart`);
        assert.ok(i === 0 || t > ticks[i - 1].t, `${name}: out of order`);
        assert.equal(d.getHours() + d.getMinutes(), 0, `${name}: ${label} starts at midnight`);
        // A year is the only thing that needs saying about its first day.
        if (days > 91 && d.getMonth() === 0 && d.getDate() === 1) {
          assert.equal(label, String(d.getFullYear()), name);
        }
      });
    }
  }
});

test('the reading nearest the pointer', () => {
  const at = [0, 10, 20, 100];
  assert.deepEqual([-5, 4, 6, 59, 61, 500].map((t) => nearest(at, t)), [0, 0, 1, 2, 3, 3]);
  assert.equal(nearest([42], 7), 0);
});

// ===== Faces =====

test('a name comes down to its letters, whatever it is dressed up in', () => {
  const cases = {
    'Ada Lovelace': 'AL',
    'ada': 'A',
    '__ada.lovelace__': 'AL',
    '@ada': 'A',
    '♡ Ada ♡': 'A',
    '꒰ა Clara ໒꒱': 'C',
    'Zoë O’Neill': 'ZO',
    '李小龍': '李',
    '♡♡♡': '',
    '': '',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(initials(name), want, name);
});

test('first, second, eleventh', () => {
  const said = [1, 2, 3, 4, 11, 12, 13, 21, 111, 122].map(ordinal);
  assert.deepEqual(said, '1st 2nd 3rd 4th 11th 12th 13th 21st 111th 122nd'.split(' '));
});

// ===== Which of it =====

test('“the last month” is the last month there is anything for', () => {
  const readings = [noon(2025, 1, 1), noon(2025, 6, 1), noon(2025, 6, 20), noon(2025, 7, 1)].map((t) => ({ t }));
  assert.deepEqual(filterRange(readings, 31), readings.slice(1));
  assert.deepEqual(filterRange(readings, 0), readings, 'all of it');
  assert.deepEqual(filterRange(readings, 2), readings.slice(-2), 'never less than a line');
  assert.deepEqual(filterRange([], 30), []);
});

test('a day says who came and who went, each once', () => {
  const t = noon(2025, 6, 1);
  const days = buildDayActivity(
    [{ username: 'ada', since: t }],
    [
      { t, kind: 'follow', username: 'ada' },
      { t, kind: 'follow', username: 'gone' },
      { t: noon(2025, 6, 3), kind: 'unfollow', username: 'gone' },
    ],
  );
  const names = (list) => list.map((p) => p.username);
  assert.deepEqual([...days.keys()], ['2025-06-01', '2025-06-03']);
  assert.deepEqual(names(days.get('2025-06-01').follows), ['ada', 'gone']);
  assert.deepEqual(names(days.get('2025-06-03').unfollows), ['gone']);
});

test('days without a view are days too', () => {
  const views = [noon(2025, 3, 7), noon(2025, 3, 7), noon(2025, 3, 11)].map((t) => ({ t, id: 'x' }));
  const days = viewsPerDay(views, 7, noon(2025, 3, 12));
  assert.deepEqual(
    days.map((d) => `${d.key} ${d.count}`),
    [
      '2025-03-06 0',
      '2025-03-07 2',
      '2025-03-08 0',
      // Where the clocks went forward in the night: still one day, and only one.
      '2025-03-09 0',
      '2025-03-10 0',
      '2025-03-11 1',
      '2025-03-12 0',
    ],
  );
});
