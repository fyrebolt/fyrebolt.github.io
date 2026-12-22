// ===== Springs =====
//
// Everything that moves on the iPad is one of these, not a CSS transition. The
// difference is what happens when you change your mind: a transition has a
// start, an end and a duration, so grabbing it halfway means throwing away
// whatever speed it had. A spring only has a position, a velocity and somewhere
// it would like to be — retarget it mid-flight and it curves toward the new
// place at the speed it was already going. That is the whole reason swiping an
// app away feels continuous with the finger that did it.
//
// The parameters are Apple's (WWDC18, "Designing Fluid Interfaces"): `response`
// is roughly how long the trip takes, in seconds, and `damping` is how much it
// overshoots — 1 arrives and stops, lower rings a little.

export interface SpringParams {
  /** Period of the undamped oscillation, in seconds. Smaller is snappier. */
  response: number;
  /** 1 = critically damped, no overshoot. Below 1 it bounces. */
  damping: number;
}

/** Follows a finger: fast enough to read as attached, soft enough to hide jitter. */
export const TRACK: SpringParams = { response: 0.11, damping: 1 };
/** An app growing out of its icon. */
export const OPEN: SpringParams = { response: 0.44, damping: 0.88 };
/** An app falling back into its icon. */
export const CLOSE: SpringParams = { response: 0.42, damping: 0.84 };
/** Cards rearranging, pages settling, everything else. */
export const SETTLE: SpringParams = { response: 0.4, damping: 0.9 };

/**
 * How far to step them each frame. One late frame is a hiccup, usually an app
 * starting up, and to jump ahead over it would be the thing people noticed: it
 * counts as a short one. Where every frame is late, they have to be counted in
 * full, or the whole iPad moves as if through syrup.
 */
export class FrameClock {
  private last = 0;
  private before: [number, number] = [0, 0];

  /** Seconds to move on by, in the frame at `now` ms. */
  tick(now: number): number {
    const gone = this.last ? (now - this.last) / 1000 : 1 / 60;
    const dt = Math.min(gone, Math.max(0.034, Math.min(...this.before)), 0.25);
    this.last = now;
    this.before = [this.before[1], gone];
    return dt;
  }

  /** Nothing has been moving. The next frame is the first. */
  reset() {
    this.last = 0;
    this.before = [0, 0];
  }
}

export class Spring {
  value: number;
  velocity = 0;
  target: number;
  /** How close counts as arrived, in the spring's own units. */
  readonly epsilon: number;

  private omega = 0;
  private zeta = 1;

  constructor(value = 0, epsilon = 0.3) {
    this.value = value;
    this.target = value;
    this.epsilon = epsilon;
    this.tune(SETTLE);
  }

  tune({ response, damping }: SpringParams) {
    this.omega = (2 * Math.PI) / Math.max(0.01, response);
    // Overdamped springs just feel stuck; nothing here wants one.
    this.zeta = Math.min(1, Math.max(0.05, damping));
  }

  /** Aim somewhere new, keeping the current speed unless given another. */
  to(target: number, params?: SpringParams, velocity?: number) {
    if (params) this.tune(params);
    this.target = target;
    if (velocity !== undefined) this.velocity = velocity;
  }

  /** Be somewhere, now, at rest. */
  jump(value: number) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  get settled(): boolean {
    return this.value === this.target && this.velocity === 0;
  }

  /** As good as there. The rest of the way takes a while, and can't be seen. */
  get near(): boolean {
    const { epsilon } = this;
    return (
      Math.abs(this.value - this.target) < epsilon * 6 && Math.abs(this.velocity) < epsilon * 72
    );
  }

  /**
   * Advance by `dt` seconds.
   *
   * This is the closed-form solution of the damped oscillator rather than an
   * integration step, so it is exact at any `dt`: a 120 Hz iPad, a 60 Hz
   * laptop and a tab that just dropped six frames all trace the same curve,
   * and no combination of stiffness and frame time can make it blow up.
   */
  step(dt: number) {
    if (this.settled) return;
    const { omega, zeta } = this;
    const d = this.value - this.target;
    const v = this.velocity;
    const decay = Math.exp(-zeta * omega * dt);

    let nextD: number;
    let nextV: number;
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const b = (v + zeta * omega * d) / wd;
      const cos = Math.cos(wd * dt);
      const sin = Math.sin(wd * dt);
      nextD = decay * (d * cos + b * sin);
      nextV = decay * (v * cos - ((v * zeta * omega + omega * omega * d) / wd) * sin);
    } else {
      const c = v + omega * d;
      nextD = decay * (d + c * dt);
      nextV = decay * (v - omega * c * dt);
    }

    // Close enough and slow enough: land exactly, so `settled` is a clean
    // equality and the frame loop can go back to sleep.
    if (Math.abs(nextD) < this.epsilon && Math.abs(nextV) < this.epsilon * 12) {
      this.value = this.target;
      this.velocity = 0;
      return;
    }
    this.value = this.target + nextD;
    this.velocity = nextV;
  }
}
