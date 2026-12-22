// Tests for src/home/followers.ts — the build-time summary behind the Home
// Screen's Instagram widget. It is the one place the site restates a real
// number in a second spot, so it has to agree with the tracker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { summarizeFollowers } from '../src/home/followers.ts';

const at = (days, followers) => ({
  t: new Date(Date.UTC(2026, 0, 1) + days * 86_400_000).toISOString(),
  followers,
});

test('the headline is the latest reading, whatever order they come in', () => {
  const s = summarizeFollowers({ account: 'me', snapshots: [at(200, 30), at(0, 10), at(100, 20)] });
  assert.equal(s.followers, 30);
  assert.equal(s.since, 2026);
});

test('the change is measured against the count as of that day', () => {
  // 200 - 90 = day 110; the last thing known by then was day 100's 20.
  const s = summarizeFollowers({ account: 'me', snapshots: [at(0, 10), at(100, 20), at(200, 30)] });
  assert.equal(s.delta, 10);
});

test('no change is claimed for a period the history does not cover', () => {
  const s = summarizeFollowers({ account: 'me', snapshots: [at(0, 10), at(20, 14)] });
  assert.equal(s.delta, null);
});

test('the line is even in time, not in readings', () => {
  // Ten readings on the last day must not take up most of the chart.
  const busy = Array.from({ length: 10 }, (_, i) => at(100 + i / 24, 50));
  const s = summarizeFollowers({ account: 'me', snapshots: [at(0, 0), ...busy] }, { points: 11 });
  assert.deepEqual(s.trend.slice(0, 9), Array(9).fill(0));
  assert.equal(s.trend[10], 50);
});

test('nothing to summarise is null, not a crash', () => {
  assert.equal(summarizeFollowers({ account: 'me', snapshots: [] }), null);
  assert.equal(summarizeFollowers({ account: 'me', snapshots: [{ t: 'nope', followers: 3 }] }), null);
  assert.deepEqual(summarizeFollowers({ account: 'me', snapshots: [at(0, 7)] }).trend, [7]);
});

test('the real history still fits the shape', () => {
  const data = JSON.parse(readFileSync(new URL('../public/instagram/history.json', import.meta.url)));
  const s = summarizeFollowers(data);
  const newest = data.snapshots.reduce((a, b) => (Date.parse(b.t) >= Date.parse(a.t) ? b : a));
  assert.equal(s.followers, newest.followers);
  assert.ok(s.trend.length > 2 && s.trend.every(Number.isFinite));
  assert.ok(JSON.stringify(s).length < 1000, 'the point of a summary is that it is small');
});
