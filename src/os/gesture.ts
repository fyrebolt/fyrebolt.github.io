// ===== Gesture maths =====
//
// What a finger meant, as opposed to where it was. Kept free of the DOM so the
// decision that matters most — did that swipe mean "home", "show me everything"
// or "never mind"? — can be tested without one.

interface Sample {
  t: number;
  x: number;
  y: number;
}

/** How far back a velocity estimate looks. Long enough to ignore one bad event. */
const WINDOW_MS = 90;
/** A finger that hasn't reported for this long has stopped, whatever it did before. */
const STALE_MS = 60;

/** Speed of a pointer, in px/s, measured over the last few events. */
export class VelocityTracker {
  private samples: Sample[] = [];

  reset() {
    this.samples = [];
  }

  add(x: number, y: number, t: number) {
    this.samples.push({ x, y, t });
    while (this.samples.length > 2 && t - this.samples[0].t > WINDOW_MS) this.samples.shift();
  }

  /**
   * Velocity as of `now`. Releasing after a pause has to read as zero — a
   * finger that stops moving stops sending events, so without the staleness
   * check a swipe-and-hold would be thrown at the speed it was last travelling.
   */
  at(now: number): { x: number; y: number } {
    const last = this.samples[this.samples.length - 1];
    const first = this.samples[0];
    if (!last || !first || now - last.t > STALE_MS) return { x: 0, y: 0 };
    const dt = (last.t - first.t) / 1000;
    if (dt < 0.004) return { x: 0, y: 0 };
    return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
  }
}

/**
 * How much further something moving at `velocity` px/s would coast before
 * friction stopped it — UIScrollView's deceleration curve, summed. Deciding on
 * where a flick was *heading* rather than where the finger let go is what makes
 * a short fast swipe and a long slow one both do what you expected.
 */
export function project(velocity: number, deceleration = 0.995): number {
  return ((velocity / 1000) * deceleration) / (1 - deceleration);
}

/** Let go of at more than this, in px/s, something was thrown. */
const FLICK = 320;

/**
 * Which of two ends something goes to when it is let go of. If it was thrown,
 * the way it was thrown, however short a throw it was. If not, the nearer one.
 *
 * `at` is how far along the finger had it, from 0 to 1, and `velocity` how fast
 * it was going towards 1, in px/s.
 */
export function letGo(at: number, velocity: number): 0 | 1 {
  if (Math.abs(velocity) > FLICK) return velocity > 0 ? 1 : 0;
  return at > 0.5 ? 1 : 0;
}

/** iOS's elastic edge: `over` px past the limit moves less and less, never past `size`. */
export function rubberband(over: number, size: number, stiffness = 0.55): number {
  if (size <= 0) return 0;
  const sign = Math.sign(over);
  return sign * (1 - 1 / ((Math.abs(over) * stiffness) / size + 1)) * size;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface PanSummary {
  /** Horizontal travel since the finger went down. */
  dx: number;
  /** Travel up the screen since the finger went down. */
  up: number;
  vx: number;
  /** Speed up the screen; negative is heading back down. */
  vUp: number;
  width: number;
  height: number;
}

export type PanOutcome = 'home' | 'switcher' | 'cancel' | 'previous' | 'next';

/**
 * How far up a drag was going to end, had nobody let go of it. Being thrown up
 * means something of its own. Coming back down counts for as far as it would have
 * coasted: that is what tells putting it back from a hand that sinks as it stops.
 */
export function heading(up: number, vUp: number): number {
  return up + Math.min(0, project(vUp, 0.998));
}

/**
 * What a drag on the Home indicator was asking for.
 *
 *   sideways, low down  → the neighbouring app
 *   thrown up           → home
 *   anything else       → the nearest to where it was heading: the app itself, the
 *                         app switcher above it, or home, once it is nearly at the top
 */
export function resolvePan({ dx, up, vx, vUp, width, height }: PanSummary): PanOutcome {
  if (up < height * 0.14 && vUp < 500) {
    // Sideways, away from where it started. Flicked back the other way, it stays.
    const v = vx * Math.sign(dx);
    const landX = Math.abs(dx) + project(v) * 0.6;
    const flicked = v > FLICK && v > Math.abs(vUp);
    if (flicked || (v > -FLICK && landX > width * 0.22 && landX > up)) {
      // Dragging right uncovers what was to the left: the app before this one.
      return dx > 0 ? 'previous' : 'next';
    }
  }
  if (vUp > 380 && up + project(vUp) > height * 0.16) return 'home';
  const end = heading(up, vUp);
  if (end > height * 0.62) return 'home';
  if (end > height * 0.13) return 'switcher';
  return 'cancel';
}
