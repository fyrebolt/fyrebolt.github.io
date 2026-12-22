// ===== Round numbers for the edges of a chart =====

/** Values to rule across a chart: at most `gaps` + 1 of them, enclosing the data. */
export function valueTicks(min: number, max: number, gaps = 4): number[] {
  for (let power = 1; ; power *= 10) {
    for (const digit of [1, 2, 2.5, 5]) {
      const step = digit * power;
      if (!Number.isInteger(step)) continue;
      let lo = Math.floor(min / step);
      let hi = Math.ceil(max / step);
      // Dead level: give it a rule either side, so the line runs through the middle.
      if (lo === hi) {
        lo -= 1;
        hi += 1;
      }
      if (hi - lo > gaps) continue;
      return Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) * step);
    }
  }
}

export interface TimeTick {
  t: number;
  label: string;
}

const DAY = 86_400_000;
const STEPS = [
  ...[1, 2, 7, 14].map((n) => ({ unit: 'day' as const, n, span: n * DAY })),
  ...[1, 2, 3, 6].map((n) => ({ unit: 'month' as const, n, span: n * 30 * DAY })),
  ...[1, 2, 5, 10].map((n) => ({ unit: 'year' as const, n, span: n * 365 * DAY })),
];

/**
 * Dates to mark along the bottom, at most `most` of them, each on a boundary
 * people think in: a day, the first of a month, New Year. January is written as
 * its year, which is the only place the year needs saying.
 */
export function timeTicks(from: number, to: number, most: number): TimeTick[] {
  for (const step of STEPS) {
    if ((to - from) / step.span > most + 1) continue;
    const ticks: TimeTick[] = [];
    for (const d of boundaries(step.unit, step.n, new Date(from))) {
      if (d.getTime() > to) break;
      if (d.getTime() >= from) ticks.push({ t: d.getTime(), label: label(d, step.unit) });
    }
    if (ticks.length <= most) return ticks;
  }
  return [];
}

function* boundaries(unit: 'day' | 'month' | 'year', n: number, from: Date) {
  const y = from.getFullYear();
  const m = from.getMonth();
  // Built from parts every time, never by adding milliseconds: a day is not
  // always 24 hours long.
  for (let i = 0; ; i++) {
    if (unit === 'day') yield new Date(y, m, from.getDate() + i * n);
    else if (unit === 'month') yield new Date(y, (Math.floor(m / n) + i) * n, 1);
    else yield new Date((Math.floor(y / n) + i) * n, 0, 1);
  }
}

function label(d: Date, unit: 'day' | 'month' | 'year'): string {
  if (unit === 'day') return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  if (unit === 'year' || d.getMonth() === 0) return String(d.getFullYear());
  return d.toLocaleDateString([], { month: 'short' });
}

/** The index of whichever of `sorted` is closest to `t`. */
export function nearest(sorted: readonly number[], t: number): number {
  let lo = 0;
  let hi = sorted.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < t) lo = mid;
    else hi = mid;
  }
  return t - sorted[lo] <= sorted[hi] - t ? lo : hi;
}
