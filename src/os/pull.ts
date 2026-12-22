// ===== Pulling something down over the screen =====
//
// Control Center from the corner, Search from the middle of the Home Screen.
// Both are the same movement: a finger draws it down, it stretches a little if
// asked for more than there is, and letting go sends it the way it was heading.
//
// One of these moves one panel. It writes a single number to it, `--p`: 0 is
// away, 1 is in place. What that looks like is the stylesheet's business.

import { clamp, letGo, rubberband, VelocityTracker } from './gesture.ts';
import { FrameClock, Spring, TRACK, type SpringParams } from './spring.ts';

const IN: SpringParams = { response: 0.4, damping: 0.8 };
const OUT: SpringParams = { response: 0.3, damping: 1 };

/** Travel, in px, before a press counts as a pull. */
const SLOP = 6;
/** And past that, before it can be a flick. A tap in a hurry isn't one. */
const REACH = 12;

export class Pull {
  private readonly p = new Spring(0, 0.002);
  private readonly tracker = new VelocityTracker();
  private el: HTMLElement | null = null;
  private raf = 0;
  private readonly clock = new FrameClock();
  private drag: { y0: number; p0: number; moved: boolean } | null = null;
  /** Told how far down it is, every time that changes. */
  private follow: ((p: number) => void) | null = null;
  /** How far a finger goes to bring it all the way, in px. */
  distance = 280;

  /** Something has hold of it, and is moving it. */
  get held(): boolean {
    return this.drag?.moved ?? false;
  }

  attach(el: HTMLElement | null, follow: ((p: number) => void) | null = null) {
    this.el = el;
    this.follow = follow;
    this.paint();
    if (!el) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  /** Send it somewhere, at the speed it was already going. */
  to(open: boolean) {
    this.p.to(open ? 1 : 0, open ? IN : OUT);
    this.wake();
  }

  /** `held` when it is already clear that this is a pull, and not a press. */
  start(y: number, t: number, held = false) {
    this.tracker.reset();
    this.tracker.add(0, y, t);
    this.drag = { y0: y, p0: this.p.target, moved: held };
  }

  /** Returns true once it is being pulled, rather than just pressed. */
  move(y: number, t: number): boolean {
    const d = this.drag;
    if (!d) return false;
    this.tracker.add(0, y, t);
    if (!d.moved) {
      if (Math.abs(y - d.y0) < SLOP) return false;
      d.moved = true;
      // From here, so it doesn't jump by the slop.
      d.y0 = y;
    }
    const raw = d.p0 + (y - d.y0) / this.distance;
    this.p.to(raw > 1 ? 1 + rubberband(raw - 1, 0.35) : Math.max(0, raw), TRACK);
    this.wake();
    return true;
  }

  /** What letting go meant: a tap, or where it was heading. */
  end(t: number): 'tap' | 'open' | 'shut' {
    const d = this.drag;
    this.drag = null;
    if (!d?.moved) return 'tap';
    const v = this.tracker.at(t).y;
    this.p.velocity = clamp(v / this.distance, -12, 12);
    // By where the finger had it, which on a slow machine is some way ahead of
    // what has been drawn.
    const at = this.p.target;
    const flicked = Math.abs(at - d.p0) * this.distance > REACH;
    return letGo(at, flicked ? v : 0) ? 'open' : 'shut';
  }

  cancel() {
    this.drag = null;
  }

  private wake() {
    if (document.visibilityState === 'hidden') {
      this.p.jump(this.p.target);
      this.paint();
      return;
    }
    // Now, and not in the next frame, even if one is on its way: something in it
    // is about to be given the keyboard, and nothing hidden can have that.
    this.paint();
    if (this.raf) return;
    this.clock.reset();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.p.step(this.clock.tick(now));
    this.paint();
    this.raf = this.p.settled && !this.drag?.moved ? 0 : requestAnimationFrame(this.frame);
  };

  private paint() {
    if (!this.el) return;
    const p = this.p.value;
    this.el.style.setProperty('--p', p.toFixed(4));
    // Asked for but not there yet counts as shown: it is about to need focus.
    this.el.style.visibility = p < 0.003 && this.p.target === 0 ? 'hidden' : 'visible';
    this.follow?.(p);
  }
}

/** There is one of each, and more than one thing can take hold of it. */
export const pulls = { control: new Pull(), search: new Pull() };
