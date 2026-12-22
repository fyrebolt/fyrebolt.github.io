// ===== Follower summary =====
//
// The Instagram widget shows one number and one line. The tracker's own data
// file is a couple of hundred kilobytes of who followed when, which is no price
// to pay for that on every visit — so vite.config.ts boils it down to this at
// build time, and the Home Screen ships with the answer already in it.

export interface FollowerSummary {
  account: string;
  followers: number;
  /** When that was last counted. */
  asOf: string;
  /** Change over the `days` days up to then, or null if the history doesn't go back that far. */
  delta: number | null;
  days: number;
  /** Year the history starts. */
  since: number;
  /** Counts at evenly spaced moments across the whole history, oldest first. */
  trend: number[];
}

interface Reading {
  t: string;
  followers: number;
}

const DAY = 86_400_000;

export function summarizeFollowers(
  data: { account: string; snapshots: readonly Reading[] },
  { days = 90, points = 36 }: { days?: number; points?: number } = {},
): FollowerSummary | null {
  const readings = data.snapshots
    .map((s) => ({ at: Date.parse(s.t), n: s.followers }))
    .filter((s) => Number.isFinite(s.at) && Number.isFinite(s.n))
    .sort((a, b) => a.at - b.at);
  const last = readings[readings.length - 1];
  if (!last) return null;
  const first = readings[0];

  /** The count as of `at`: whatever the latest reading by then said. */
  const countAt = (at: number) => {
    let n = first.n;
    for (const r of readings) {
      if (r.at > at) break;
      n = r.n;
    }
    return n;
  };

  // Readings are bunched up around whenever the tracker happened to run, so the
  // line is sampled evenly in time. Plotting them one per step would stretch a
  // busy week and squash a quiet year.
  const span = last.at - first.at;
  const trend = span
    ? Array.from({ length: points }, (_, i) => countAt(first.at + (span * i) / (points - 1)))
    : [last.n];

  const then = last.at - days * DAY;
  return {
    account: data.account,
    followers: last.n,
    asOf: new Date(last.at).toISOString(),
    delta: then >= first.at ? last.n - countAt(then) : null,
    days,
    since: new Date(first.at).getUTCFullYear(),
    trend,
  };
}
