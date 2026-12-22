// ===== Stage =====
//
// Who is where on the screen, and how they get there.
//
// Every app that has been opened stays mounted in its own window, so leaving a
// half-finished game or a video edit costs nothing and coming back is instant.
// This class moves those windows. React decides *which* windows exist; from
// then on their positions are springs, stepped once per frame and written
// straight to `style`, because a finger dragging an app has no time for a
// render in between.
//
// There is one iPad per page, so there is one Stage, and it is a plain
// singleton: `stage`. Components read it through the hooks in hooks.ts.

import type { ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { appById } from './apps.ts';
import {
  clamp,
  heading,
  lerp,
  letGo,
  project,
  resolvePan,
  rubberband,
  VelocityTracker,
} from './gesture.ts';
import { deviceMetrics, dragRect, switcherLayout, type DeviceMetrics, type Rect } from './layout.ts';
import { appForPath, currentUrl, navigate } from './router.ts';
import { reducedMotion } from './settings.ts';
import { CLOSE, FrameClock, OPEN, SETTLE, Spring, TRACK, type SpringParams } from './spring.ts';

export type View = 'home' | 'app' | 'switcher';

/** What can be drawn down over any of those. */
export type Panel = 'control' | 'search';

export interface OSState {
  /** What has the screen. */
  view: View;
  /** The app in front, or the last one that was. */
  front: string | null;
  /** Open apps, least recently used first. */
  running: readonly string[];
  /** Everything mounted, in the order it was opened: `running`, plus any on their way out. */
  windows: readonly string[];
  /** Something is visibly in flight. Apps hold off on heavy work until it lands. */
  moving: boolean;
  /** The Home indicator has hold of something. */
  dragging: boolean;
  /** The Dock has been pulled up over an app. */
  dockUp: boolean;
  /** Control Center or Search, while either is up. */
  panel: Panel | null;
  /** The app whose link opened this one, for the way back in the status bar. */
  returnTo: string | null;
  /** Bumped whenever an app's code arrives (or fails to). */
  loads: number;
}

/** Where an icon is drawn. The same app has one in several places. */
export type IconPlace = 'page' | 'dock' | 'library' | 'search' | 'widget';

export interface WindowParts {
  /** Moves. */
  root: HTMLElement;
  /** Has the size and the corners, and clips. */
  frame: HTMLElement;
  /** The app at full size, scaled to fit the frame. */
  content: HTMLElement;
  /** Its icon, over the top, for the beginning and end of the flight. */
  cover: HTMLElement;
}

export interface Layers {
  screen: HTMLElement;
  /** Icons and widgets. */
  home: HTMLElement;
  /** The blurred copy of the wallpaper. */
  blur: HTMLElement;
  dock: HTMLElement;
}

export interface LaunchOptions {
  /** The icon it grows out of. Found automatically when left out. */
  from?: HTMLElement | null;
  /** `link` slides in beside the app that opened it, with a way back. */
  via?: 'icon' | 'link';
  animate?: boolean;
  /** False when the address already says so (Back, Forward, first load). */
  history?: boolean;
  /** A specific address inside the app. Defaults to wherever it was left. */
  url?: string;
}

/** Corner radius of an icon, as a fraction of its size. */
export const ICON_RADIUS = 0.2237;
/** The cover art is laid out at this size and scaled from there. */
export const COVER_SIZE = 128;

const COVER_IN: SpringParams = { response: 0.3, damping: 1 };
const COVER_OUT: SpringParams = { response: 0.2, damping: 1 };
const FADE: SpringParams = { response: 0.3, damping: 1 };
const SWITCH: SpringParams = { response: 0.38, damping: 1 };

/** Under this much travel, in px, a press is a click. */
export const SLOP = 6;

/** Gap between apps when they slide past each other. */
const FILM_GAP = 0.03;

const smooth = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

class Win {
  readonly id: string;
  readonly cx = new Spring();
  readonly cy = new Spring();
  readonly w = new Spring();
  readonly h = new Spring();
  readonly r = new Spring(0, 0.1);
  /** 1 looks like its icon, 0 looks like the app. */
  readonly cover = new Spring(1, 0.004);
  readonly alpha = new Spring(1, 0.004);
  parts: WindowParts | null = null;
  shown = false;
  /** What to do when it lands. */
  leaving: 'home' | 'quit' | null = null;
  /** The icon it was opened from, which is the first choice for going back to. */
  origin: HTMLElement | null = null;
  /** The icon blanked out right now, because this window is standing in for it. */
  away: HTMLElement | null = null;

  constructor(id: string) {
    this.id = id;
  }

  private get all() {
    return [this.cx, this.cy, this.w, this.h, this.r, this.cover, this.alpha];
  }

  get settled() {
    return this.all.every((s) => s.settled);
  }

  get near() {
    return this.all.every((s) => s.near);
  }

  step(dt: number) {
    for (const s of this.all) s.step(dt);
  }

  /** Skip to the end of whatever it was doing. */
  arrive() {
    for (const s of this.all) s.jump(s.target);
  }

  jump(rect: Rect) {
    this.cx.jump(rect.cx);
    this.cy.jump(rect.cy);
    this.w.jump(rect.w);
    this.h.jump(rect.h);
    this.r.jump(rect.r);
  }

  to(rect: Rect, params: SpringParams) {
    // Position may overshoot; size shouldn't, or a window opening to fill the
    // screen would briefly be bigger than it.
    const size = { response: params.response, damping: Math.min(1, params.damping + 0.12) };
    this.cx.to(rect.cx, params);
    this.cy.to(rect.cy, params);
    this.w.to(rect.w, size);
    this.h.to(rect.h, size);
    this.r.to(rect.r, size);
  }

  get rect(): Rect {
    return {
      cx: this.cx.value,
      cy: this.cy.value,
      w: this.w.value,
      h: this.h.value,
      r: this.r.value,
    };
  }
}

interface Pan {
  from: View;
  x0: number;
  y0: number;
  /** Where it has got to. */
  x: number;
  y: number;
  moved: boolean;
}

interface CardDrag {
  id: string | null;
  x0: number;
  y0: number;
  scroll0: number;
  axis: 'none' | 'lift' | 'scroll';
}

export class Stage {
  state: OSState = {
    view: 'home',
    front: null,
    running: [],
    windows: [],
    moving: false,
    dragging: false,
    dockUp: false,
    panel: null,
    returnTo: null,
    loads: 0,
  };

  metrics: DeviceMetrics = deviceMetrics(1440, 900);

  private listeners = new Set<() => void>();
  private wins = new Map<string, Win>();
  private layers: Layers | null = null;
  private icons = new Map<string, Map<IconPlace, HTMLElement>>();

  /** 1 = Home Screen, 0 = something is in front of it. */
  private home = new Spring(1, 0.002);
  private dock = new Spring(1, 0.002);
  /** How far the switcher is scrolled back from the newest app. */
  private scroll = new Spring(0);
  /** How far Search has been drawn down, 0 to 1. The Home Screen makes way for it. */
  private under = 0;

  private raf = 0;
  private readonly clock = new FrameClock();
  /** Reduced motion, sampled when a movement starts. */
  private still = false;
  private pan: Pan | null = null;
  private card: CardDrag | null = null;
  private tracker = new VelocityTracker();
  /** A window is flying out of a Dock that is itself on top of an app. */
  private overDock = false;
  /** The Dock has been dragged into view over an app, and hasn't settled since. */
  private dockLifted = false;

  private modules = new Map<string, ComponentType>();
  private pending = new Map<string, Promise<void>>();
  private failures = new Set<string>();
  /** Where each app was left, so its icon returns there. */
  private urls = new Map<string, string>();

  /** Set by the Home Screen: flicking up from it returns to the first page. */
  onHomeFlick: (() => void) | null = null;

  // --- Store ---------------------------------------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(patch: Partial<OSState>, sync = false) {
    const next = { ...this.state, ...patch };
    const changed = (Object.keys(patch) as (keyof OSState)[]).some(
      (k) => next[k] !== this.state[k],
    );
    if (!changed) return;
    this.state = next;
    const emit = () => {
      for (const fn of [...this.listeners]) fn();
    };
    // Windows have to be in the document before they can be put anywhere.
    if (sync) flushSync(emit);
    else emit();
  }

  // --- Wiring ---------------------------------------------------------------

  attachLayers(layers: Layers | null) {
    this.layers = layers;
    if (layers) this.paint();
  }

  attachWindow(id: string, parts: WindowParts | null) {
    const win = this.wins.get(id);
    if (!win) return;
    win.parts = parts;
    if (parts) {
      this.paintWindow(win);
      this.applyOrder();
    }
  }

  registerIcon(id: string, place: IconPlace, el: HTMLElement): () => void {
    let places = this.icons.get(id);
    if (!places) this.icons.set(id, (places = new Map()));
    places.set(place, el);
    return () => {
      if (places.get(place) === el) places.delete(place);
    };
  }

  setMetrics(metrics: DeviceMetrics) {
    const { pan, metrics: before } = this;
    if (JSON.stringify(metrics) === JSON.stringify(before)) return;
    this.metrics = metrics;
    // A resize isn't a gesture: whatever was moving simply is where it was
    // going, at the new size.
    this.card = null;
    this.scroll.jump(0);
    const { view, front } = this.state;
    for (const win of this.wins.values()) {
      if (view === 'app' && win.id === front) {
        win.jump(this.full());
        win.cover.jump(0);
        win.alpha.jump(1);
      } else if (view === 'switcher') {
        win.jump(this.slot(win.id));
      }
    }
    this.finish();
    if (pan) this.keepHold(pan, metrics.width / before.width, metrics.height / before.height);
  }

  private win(id: string): Win {
    let win = this.wins.get(id);
    if (!win) this.wins.set(id, (win = new Win(id)));
    return win;
  }

  // --- App code -------------------------------------------------------------

  /** Fetch an app's code. Cheap to call often: hovering an icon does. */
  load(id: string): Promise<void> {
    const app = appById(id);
    if (!app || this.modules.has(id)) return Promise.resolve();
    const inflight = this.pending.get(id);
    if (inflight) return inflight;
    this.failures.delete(id);
    const p = app
      .load()
      .then((m) => {
        this.modules.set(id, m.default);
      })
      .catch((err: unknown) => {
        console.error(`Couldn’t load ${app.label}`, err);
        this.failures.add(id);
      })
      .finally(() => {
        this.pending.delete(id);
        this.set({ loads: this.state.loads + 1 });
      });
    this.pending.set(id, p);
    return p;
  }

  moduleFor(id: string): ComponentType | undefined {
    return this.modules.get(id);
  }

  failed(id: string): boolean {
    return this.failures.has(id);
  }

  // --- Geometry -------------------------------------------------------------

  /** A pointer's position in the display's own pixels, wherever the iPad is drawn. */
  toLocal(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.layers?.screen.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  }

  private full(): Rect {
    const { width, height, screenRadius } = this.metrics;
    return { cx: width / 2, cy: height / 2, w: width, h: height, r: screenRadius };
  }

  private slot(id: string): Rect {
    const { width, height, compact } = this.metrics;
    const i = this.state.running.indexOf(id);
    const { slots } = switcherLayout(this.state.running.length, width, height, compact);
    const s = slots[i] ?? this.full();
    return { ...s, cx: s.cx + this.scroll.value };
  }

  private maxScroll(): number {
    const { width, height, compact } = this.metrics;
    return switcherLayout(this.state.running.length, width, height, compact).maxScroll;
  }

  /** Where `id` belongs in a row of apps, given where the one in front is. */
  private filmRect(id: string, front: Rect, frontId: string): Rect {
    const { running } = this.state;
    const steps = running.indexOf(id) - running.indexOf(frontId);
    return { ...front, cx: front.cx + steps * front.w * (1 + FILM_GAP) };
  }

  /**
   * Where `id` belongs if the switcher were being looked at so closely that the
   * card in front filled `front`. Moving into and out of the switcher is then
   * just a camera move, and nothing changes places on the way.
   */
  private zoomRect(id: string, front: Rect, frontId: string): Rect {
    const a = this.slot(id);
    const b = this.slot(frontId);
    const z = front.w / b.w;
    return {
      cx: front.cx + (a.cx - b.cx) * z,
      cy: front.cy + (a.cy - b.cy) * z,
      w: a.w * z,
      h: a.h * z,
      r: front.r,
    };
  }

  /** An icon's resting place, whatever the Home Screen is doing right now. */
  private measure(el: HTMLElement): Rect | null {
    const layers = this.layers;
    if (!layers || !el.isConnected) return null;
    const { home, dock, screen } = layers;
    const saved = [home.style.transform, dock.style.transform];
    home.style.transform = 'none';
    dock.style.transform = 'none';
    const s = screen.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    [home.style.transform, dock.style.transform] = saved;
    const { width, height } = this.metrics;
    // The iPad itself may be mid-entrance, and so scaled.
    const k = s.width / width || 1;
    const cx = (b.left + b.width / 2 - s.left) / k;
    const cy = (b.top + b.height / 2 - s.top) / k;
    if (!b.width || cx < 0 || cx > width || cy < 0 || cy > height) return null;
    const size = b.width / k;
    return { cx, cy, w: size, h: size, r: size * ICON_RADIUS };
  }

  /** The best icon to fly to: the one it came from, or whichever is on screen. */
  private findIcon(id: string, preferred?: HTMLElement | null) {
    const places = this.icons.get(id);
    const all = [
      preferred,
      ...(['page', 'dock', 'widget'] as const).map((p) => places?.get(p)),
    ];
    for (const el of all) {
      const rect = el && this.measure(el);
      if (rect) return { el, rect };
    }
    return null;
  }

  // --- Opening --------------------------------------------------------------

  launch(
    id: string,
    { from, via = 'icon', animate = true, history = true, url }: LaunchOptions = {},
  ) {
    const app = appById(id);
    if (!app) return;
    const { view, front: before, dockUp, panel } = this.state;
    void this.load(id);
    this.pan = null;
    this.card = null;

    if (view === 'app' && before === id) {
      this.closePanel();
      this.settleApp();
      if (history && url && url !== currentUrl()) navigate(url);
      return;
    }

    this.remember();
    const goTo = url ?? this.urls.get(id) ?? app.route;
    // Thrown away a moment ago and still sliding off: that copy is gone.
    const old = this.wins.get(id);
    if (old?.leaving === 'quit') this.drop(old);

    const full = this.full();
    const win = this.win(id);
    const beside = via === 'link' && view === 'app' && before !== null;
    const zooming = view === 'switcher' && win.shown;
    // Where the camera move ends, worked out before this app becomes the most
    // recent one and all the cards' places change.
    const zoomed = new Map<Win, Rect>();
    if (zooming) {
      for (const other of this.wins.values()) {
        if (other !== win && other.shown && !other.leaving) {
          zoomed.set(other, this.zoomRect(other.id, full, id));
        }
      }
    }

    const { windows, running } = this.state;
    // Synchronously, because the window has to be in the document — with the
    // app in it, if the code is already here — before it can fly anywhere.
    this.set(
      {
        view: 'app',
        front: id,
        windows: windows.includes(id) ? windows : [...windows, id],
        running: [...running.filter((r) => r !== id), id],
        dragging: false,
        dockUp: false,
        panel: null,
        returnTo: beside ? before : null,
        moving: true,
      },
      true,
    );
    if (history) navigate(goTo);
    win.leaving = null;
    this.overDock = (dockUp || panel !== null || view === 'switcher') && !beside && !zooming;
    this.dockLifted = zooming;
    // Search has it out of sight already. Without this it would come back into
    // view as Search leaves, only to go again.
    if (this.under > 0.5) {
      this.home.jump(0);
      this.dock.jump(0);
    }

    if (!animate || document.visibilityState === 'hidden') {
      win.jump(full);
      win.cover.jump(0);
      win.alpha.jump(1);
      this.reveal(win);
      this.home.to(0);
      this.dock.to(0);
      this.finish();
      return;
    }

    if (reducedMotion()) {
      if (!win.shown) {
        win.origin = panel ? null : (this.findIcon(id, from)?.el ?? null);
        win.alpha.jump(0);
      }
      win.jump(full);
      win.cover.jump(0);
      for (const other of zoomed.keys()) this.fade(other);
    } else if (zooming) {
      for (const [other, rect] of zoomed) other.to(rect, OPEN);
      win.to(full, OPEN);
    } else if (beside) {
      const step = full.w * (1 + FILM_GAP);
      win.jump({ ...full, cx: full.cx + step });
      win.cover.jump(0);
      win.alpha.jump(1);
      win.to(full, SWITCH);
      this.wins.get(before)?.to({ ...full, cx: full.cx - step }, SWITCH);
    } else {
      if (!win.shown) {
        const icon = this.findIcon(id, from);
        // One on a panel will be gone by the time there is a way back to it.
        win.origin = panel ? null : (icon?.el ?? null);
        this.blank(win, icon?.el ?? null);
        win.jump(icon?.rect ?? { ...full, w: full.w * 0.4, h: full.h * 0.4, r: 24 });
        win.cover.jump(icon ? 1 : 0);
        win.alpha.jump(icon ? 1 : 0);
      }
      if (view === 'switcher') this.fadeCards(win);
      win.to(full, OPEN);
    }
    win.cover.to(0, COVER_OUT);
    win.alpha.to(1, FADE);
    this.reveal(win);
    this.home.to(0, { response: 0.4, damping: 1 });
    this.dock.to(0, { response: 0.34, damping: 1 });
    this.applyOrder();
    this.wake();
  }

  /** Opens whatever the address bar says, without the show. For first load. */
  boot() {
    const app = appForPath(window.location.pathname);
    if (!app) return;
    this.launch(app.id, { animate: false, history: false });
  }

  /** The address changed by itself (Back, Forward): catch up with it. */
  followAddress = () => {
    const app = appForPath(window.location.pathname);
    const { view, front } = this.state;
    if (!app) {
      if (view !== 'home') this.goHome({ history: false });
      return;
    }
    if (view === 'app' && front === app.id) {
      this.urls.set(app.id, currentUrl());
      return;
    }
    this.launch(app.id, { history: false, url: currentUrl() });
  };

  /** Note where the current app is before the address moves on. */
  private remember() {
    const { front } = this.state;
    if (front && appForPath(window.location.pathname)?.id === front) {
      this.urls.set(front, currentUrl());
    }
  }

  // --- Going home -----------------------------------------------------------

  goHome({ history = true }: { history?: boolean } = {}) {
    const { view, front } = this.state;
    this.pan = null;
    this.card = null;
    if (view === 'home') {
      // Already there, or on the way. Put back anything a drag had disturbed.
      this.fadeCards();
      this.home.to(1, SETTLE);
      this.dock.to(1, SETTLE);
      this.set({ dragging: false, panel: null });
      this.wake();
      return;
    }
    this.remember();
    this.commitRecency();
    const win = view === 'app' && front ? this.wins.get(front) : undefined;
    this.overDock = false;
    this.dockLifted = false;
    this.set({
      view: 'home',
      dragging: false,
      dockUp: false,
      panel: null,
      returnTo: null,
      moving: true,
    });
    if (history) navigate('/');

    this.fadeCards(win);
    if (win) {
      const icon = this.findIcon(win.id, win.origin);
      win.leaving = 'home';
      if (icon && !reducedMotion()) {
        this.blank(win, icon.el);
        win.to(icon.rect, CLOSE);
        win.cover.to(1, COVER_IN);
      } else {
        // No icon in sight to land on (or no movement wanted): just leave.
        const full = this.full();
        this.blank(win, null);
        if (!reducedMotion()) win.to({ ...full, w: full.w * 0.3, h: full.h * 0.3, r: 24 }, CLOSE);
        win.alpha.to(0, COVER_OUT);
      }
    }
    this.home.to(1, { response: 0.46, damping: 0.9 });
    this.dock.to(1, { response: 0.42, damping: 0.9 });
    this.applyOrder();
    this.wake();
  }

  private fade(win: Win) {
    // Something already on its way into an icon can finish the trip.
    if (!win.shown || win.leaving) return;
    const r = win.rect;
    if (!reducedMotion()) win.to({ ...r, w: r.w * 0.92, h: r.h * 0.92 }, SETTLE);
    win.alpha.to(0, { response: 0.22, damping: 1 });
    win.leaving = 'home';
  }

  private fadeCards(except?: Win) {
    for (const win of this.wins.values()) if (win !== except) this.fade(win);
  }

  // --- Switcher -------------------------------------------------------------

  openSwitcher() {
    const { view, front, running } = this.state;
    if (view === 'switcher') return;
    this.pan = null;
    this.remember();
    this.commitRecency();
    this.scroll.jump(0);
    const wasHome = view === 'home';
    this.set({
      view: 'switcher',
      dragging: false,
      dockUp: false,
      panel: null,
      returnTo: null,
      moving: true,
    });
    const reduced = reducedMotion();
    for (const id of running) {
      const win = this.wins.get(id);
      if (!win) continue;
      const slot = this.slot(id);
      win.leaving = null;
      this.blank(win, null);
      if (!win.shown) {
        // Coming from an app the camera pulls back; from home the cards arrive
        // from the left, the way they do when you swipe up and hold.
        const start =
          wasHome || !front || reduced
            ? { ...slot, cx: slot.cx - (reduced ? 0 : this.metrics.width * 0.22) }
            : this.zoomRect(id, this.wins.get(front)?.rect ?? this.full(), front);
        win.jump(start);
        // It was last seen turning into its icon, and that isn't what comes back.
        win.cover.jump(0);
        win.alpha.jump(wasHome || reduced ? 0 : 1);
      }
      win.cover.to(0, COVER_OUT);
      win.alpha.to(1, FADE);
      win.to(slot, SETTLE);
      this.reveal(win);
    }
    this.home.to(0, SETTLE);
    this.dock.to(1, SETTLE);
    this.applyOrder();
    this.wake();
  }

  /** Put every card where the scroll position says it goes. */
  private layoutCards(params: SpringParams, except?: string) {
    for (const id of this.state.running) {
      const win = this.wins.get(id);
      if (!win || id === except || win.leaving === 'quit') continue;
      win.to(this.slot(id), params);
    }
  }

  scrollBy(delta: number) {
    if (this.state.view !== 'switcher') return;
    const next = clamp(this.scroll.target + delta, 0, this.maxScroll());
    this.scroll.to(next, { response: 0.22, damping: 1 });
    this.wake();
  }

  /** Bring a card into view, for the keyboard. */
  showCard(id: string) {
    if (this.state.view !== 'switcher') return;
    const { width } = this.metrics;
    const s = this.slot(id);
    const off = s.cx - this.scroll.value;
    const margin = s.w / 2 + width * 0.04;
    const lo = margin - off;
    const hi = width - margin - off;
    this.scroll.to(clamp(clamp(this.scroll.target, lo, hi), 0, this.maxScroll()), SETTLE);
    this.wake();
  }

  /** A press on a card, or (id null) on the space between them. */
  cardStart(id: string | null, x: number, y: number, t: number) {
    if (this.state.view !== 'switcher') return;
    this.tracker.reset();
    this.tracker.add(x, y, t);
    this.scroll.jump(this.scroll.value);
    this.card = { id, x0: x, y0: y, scroll0: this.scroll.value, axis: 'none' };
  }

  cardMove(x: number, y: number, t: number) {
    const c = this.card;
    if (!c) return;
    this.tracker.add(x, y, t);
    const dx = x - c.x0;
    const dy = y - c.y0;
    if (c.axis === 'none') {
      if (Math.hypot(dx, dy) < SLOP) return;
      c.axis = c.id && dy < 0 && Math.abs(dy) > Math.abs(dx) ? 'lift' : 'scroll';
    }
    if (c.axis === 'lift' && c.id) {
      const win = this.wins.get(c.id);
      const slot = this.slot(c.id);
      const lift = dy < 0 ? dy : rubberband(dy, slot.h * 0.3);
      win?.to({ ...slot, cy: slot.cy + lift }, TRACK);
    } else if (c.axis === 'scroll') {
      const max = this.maxScroll();
      const raw = c.scroll0 + dx;
      const over = raw < 0 ? raw : raw > max ? raw - max : 0;
      this.scroll.to(raw - over + rubberband(over, this.metrics.width * 0.5), TRACK);
    }
    this.wake();
  }

  /** Returns true if that was a tap rather than a drag. */
  cardEnd(t: number): boolean {
    const c = this.card;
    this.card = null;
    if (!c) return false;
    const v = this.tracker.at(t);
    if (c.axis === 'lift' && c.id) {
      const win = this.wins.get(c.id);
      const slot = this.slot(c.id);
      // Where the finger has it, whether or not it has been drawn there yet.
      const lifted = slot.cy - (win?.cy.target ?? slot.cy);
      if (letGo(lifted / (slot.h * 0.84), -v.y)) this.quit(c.id);
      else win?.to(slot, SETTLE);
    } else if (c.axis === 'scroll') {
      const max = this.maxScroll();
      let landing = clamp(this.scroll.target + project(v.x), 0, max);
      if (this.metrics.compact && max > 0) {
        const pitch = max / Math.max(1, this.state.running.length - 1);
        landing = clamp(Math.round(landing / pitch) * pitch, 0, max);
      }
      this.scroll.to(landing, { response: 0.5, damping: 1 }, v.x);
    }
    this.wake();
    return c.axis === 'none';
  }

  cardCancel() {
    if (!this.card) return;
    this.card = null;
    this.layoutCards(SETTLE);
    this.wake();
  }

  /** Throw an app away. Its window unmounts once it is off the screen. */
  quit(id: string) {
    const win = this.wins.get(id);
    const { running, front, view } = this.state;
    if (!win || win.leaving === 'quit') return;
    const rect = win.rect;
    win.leaving = 'quit';
    this.urls.delete(id);
    const rest = running.filter((r) => r !== id);
    this.set({
      running: rest,
      front: front === id ? (rest[rest.length - 1] ?? null) : front,
      moving: true,
    });
    if (reducedMotion()) win.alpha.to(0, FADE);
    else win.to({ ...rect, cy: -rect.h * 0.75 }, { response: 0.34, damping: 1 });
    if (view === 'switcher') {
      this.scroll.to(clamp(this.scroll.target, 0, this.maxScroll()), SETTLE);
      this.layoutCards(SETTLE);
      if (!rest.length) {
        // Nothing left to switch to.
        window.setTimeout(() => {
          if (this.state.view === 'switcher' && !this.state.running.length) this.goHome();
        }, 180);
      }
    }
    this.applyOrder();
    this.wake();
  }

  // --- The Home indicator ---------------------------------------------------

  /**
   * Fingers stay on the glass, but a mouse can go on past the top of it. What it
   * holds waits there, however it moves about, until it comes back or lets go.
   */
  private onGlass(y: number): number {
    return clamp(y, 0, this.metrics.height);
  }

  panStart(x: number, y: number, t: number) {
    this.tracker.reset();
    this.tracker.add(x, y, t);
    this.pan = { from: this.state.view, x0: x, y0: y, x, y, moved: false };
  }

  panMove(x: number, y: number, t: number) {
    const pan = this.pan;
    if (!pan) return;
    y = this.onGlass(y);
    pan.x = x;
    pan.y = y;
    this.tracker.add(x, y, t);
    const dx = x - pan.x0;
    const up = pan.y0 - y;
    if (!pan.moved) {
      if (Math.hypot(dx, up) < SLOP) return;
      pan.moved = true;
      if (pan.from !== 'switcher') this.set({ dragging: true, moving: true, dockUp: false });
    }
    if (pan.from === 'app') this.dragApp(dx, Math.max(0, up), pan);
    else if (pan.from === 'home') this.dragHome(Math.max(0, up));
    this.wake();
  }

  /** The screen has changed size around what is being dragged, which stays in the hand. */
  private keepHold(pan: Pan, kx: number, ky: number) {
    pan.x0 *= kx;
    pan.y0 *= ky;
    if (pan.moved) this.panMove(pan.x * kx, pan.y * ky, 0);
    // It didn't travel there, so it has no speed and nothing to catch up with.
    this.tracker.reset();
    for (const win of this.wins.values()) win.arrive();
    this.home.jump(this.home.target);
    this.dock.jump(this.dock.target);
    this.paint();
  }

  private dragApp(dx: number, up: number, pan: Pan) {
    const { front, running } = this.state;
    const win = front ? this.wins.get(front) : undefined;
    if (!front || !win) return;
    this.dockLifted = true;
    const { width, height, screenRadius } = this.metrics;
    const i = running.indexOf(front);
    // Nothing on that side: stretch, don't slide. Up high the app is off its
    // rails and can be waved about freely.
    const wall = dx > 0 ? i === 0 : i === running.length - 1;
    const free = smooth(up / height, 0.04, 0.14);
    // Never more than one app along, which is as far as letting go would take it.
    const along = clamp(dx, -width * (1 + FILM_GAP), width * (1 + FILM_GAP));
    const side = wall ? rubberband(dx, width * 0.35) * (1 - free) + dx * free : along;
    const rect = dragRect(up, pan.x0 + side, pan.x0, width, height, screenRadius);
    // Waved about, but not out of sight.
    rect.cx = lerp(rect.cx, clamp(rect.cx, 0, width), free);
    // Beside each other for as long as a sideways swipe could still be meant,
    // then out to where the switcher has them.
    const spread = smooth(up / height, 0.1, 0.24);
    const now = win.rect;
    for (const id of running) {
      const other = this.wins.get(id);
      if (!other || other === win || other.leaving === 'quit') continue;
      if (!other.shown) {
        other.jump(this.filmRect(id, now, front));
        other.cover.jump(0);
        other.alpha.jump(1);
        this.reveal(other);
      }
      const film = this.filmRect(id, rect, front);
      const grid = this.zoomRect(id, rect, front);
      if (Math.abs(grid.cx - rect.cx) < rect.w / 2) {
        // Its card belongs under this one, and going there from beside it would
        // take it straight through. It goes out in one place and comes back in
        // the other.
        const there = spread > 0.5;
        const next = there ? grid : film;
        if (Math.hypot(next.cx - other.cx.value, next.cy - other.cy.value) > rect.h * 0.5) {
          other.jump(next);
          other.alpha.jump(0);
        }
        other.to(next, TRACK);
        other.alpha.to(there ? smooth(spread, 0.6, 1) : 1 - smooth(spread, 0, 0.4), FADE);
        continue;
      }
      other.alpha.to(1, FADE);
      other.to(
        {
          cx: lerp(film.cx, grid.cx, spread),
          cy: lerp(film.cy, grid.cy, spread),
          w: film.w,
          h: film.h,
          r: film.r,
        },
        TRACK,
      );
    }
    win.leaving = null;
    win.to(rect, TRACK);
    win.cover.to(0, COVER_OUT);
    win.alpha.to(1, FADE);
    this.dock.to(clamp(up / (this.dockTravel() * 1.05), 0, 1), TRACK);
    this.home.to(0, FADE);
    this.applyOrder();
  }

  private dragHome(up: number) {
    const { width, height } = this.metrics;
    const { running } = this.state;
    const p = clamp(up / (height * 0.3), 0, 1);
    this.home.to(1 - (running.length ? p : p * 0.25), TRACK);
    this.scroll.jump(0);
    for (const id of running) {
      const win = this.wins.get(id);
      if (!win || win.leaving === 'quit') continue;
      const slot = this.slot(id);
      const at = { ...slot, cx: slot.cx - (1 - p) * width * 0.3 };
      if (!win.shown) {
        win.jump(at);
        win.cover.jump(0);
        win.alpha.jump(0);
        this.reveal(win);
      }
      win.leaving = null;
      win.to(at, TRACK);
      win.cover.to(0, COVER_OUT);
      win.alpha.to(smooth(p, 0.1, 0.7), TRACK);
    }
    this.applyOrder();
  }

  /** Returns true if that was a tap rather than a drag. */
  panEnd(x: number, y: number, t: number): boolean {
    const pan = this.pan;
    this.pan = null;
    if (!pan) return false;
    if (!pan.moved) return true;
    const { width, height, compact } = this.metrics;
    const v = this.tracker.at(t);
    const up = pan.y0 - this.onGlass(y);
    const end = heading(up, -v.y);
    if (pan.from === 'switcher') {
      if (end > height * 0.05) this.goHome();
      return false;
    }
    if (pan.from === 'home') {
      if (end > height * 0.11 && -v.y < 900 && this.state.running.length) this.openSwitcher();
      else {
        this.goHome();
        if (-v.y > 300) this.onHomeFlick?.();
      }
      return false;
    }
    const outcome = resolvePan({ dx: x - pan.x0, up, vx: v.x, vUp: -v.y, width, height });
    if (outcome === 'home') this.goHome();
    else if (outcome === 'switcher') this.openSwitcher();
    else if (outcome === 'previous') this.step(-1);
    else if (outcome === 'next') this.step(1);
    else {
      const wantsDock = !compact && up > height * 0.035 && v.y < 100;
      this.settleApp(wantsDock);
    }
    return false;
  }

  panCancel() {
    const pan = this.pan;
    this.pan = null;
    if (!pan?.moved) return;
    if (pan.from === 'home') this.goHome();
    else if (pan.from === 'app') this.settleApp();
  }

  /** Put the app in front back where it belongs, with or without the Dock. */
  settleApp(dockUp = false) {
    const { front } = this.state;
    const win = front ? this.wins.get(front) : undefined;
    if (!front || !win) return;
    const full = this.full();
    this.set({ dragging: false, dockUp });
    win.to(full, SWITCH);
    for (const other of this.wins.values()) {
      if (other === win || !other.shown || other.leaving === 'quit') continue;
      const film = this.filmRect(other.id, full, front);
      // Caught on the far side of the change of place above: just fade out.
      if (other.cy.value > full.h) other.alpha.to(0, FADE);
      else other.to(film, SWITCH);
    }
    this.dock.to(dockUp ? 1 : 0, SETTLE);
    this.applyOrder();
    this.wake();
  }

  /** The app `by` places along: -1 is the one used before this. */
  step(by: -1 | 1) {
    const { running, front, view } = this.state;
    const i = front ? running.indexOf(front) : -1;
    const id = running[i + by];
    if (view !== 'app' || !front || !id) return this.settleApp();
    this.remember();
    const full = this.full();
    const now = this.wins.get(front)?.rect ?? full;
    for (const other of this.wins.values()) {
      if (other.leaving === 'quit') continue;
      if (!other.shown) {
        other.jump(this.filmRect(other.id, now, front));
        other.cover.jump(0);
        other.alpha.jump(1);
        this.reveal(other);
      }
      other.leaving = null;
      other.alpha.to(1, FADE);
      if (reducedMotion()) other.jump(this.filmRect(other.id, full, id));
      else other.to(this.filmRect(other.id, full, id), SWITCH);
    }
    // `running` keeps its order on purpose. Swiping back and forth between two
    // apps has to work, so the new one only becomes "most recent" once it has
    // actually been used — see commitRecency().
    this.set({ front: id, dragging: false, dockUp: false, returnTo: null, moving: true });
    navigate(this.urls.get(id) ?? appById(id)?.route ?? '/');
    this.dock.to(0, SETTLE);
    this.home.to(0, FADE);
    this.applyOrder();
    this.wake();
  }

  /** The app in front has been used: it is now the most recent one. */
  commitRecency() {
    const { running, front } = this.state;
    if (!front || running[running.length - 1] === front || !running.includes(front)) return;
    this.set({ running: [...running.filter((r) => r !== front), front] });
  }

  dismissDock() {
    if (this.state.dockUp) this.settleApp(false);
  }

  // --- Panels ---------------------------------------------------------------

  /** Synchronously, so that a key pressed to open Search can be typed into it. */
  openPanel(panel: Panel) {
    this.dismissDock();
    this.set({ panel }, true);
    this.paint();
  }

  closePanel() {
    if (!this.state.panel) return;
    this.set({ panel: null });
    this.paint();
  }

  /** Search has been drawn this far down over whatever is on the screen. */
  recede = (p: number) => {
    const under = clamp(p, 0, 1);
    if (under === this.under) return;
    this.under = under;
    this.layers?.screen.toggleAttribute('data-receding', under > 0 && under < 1);
    this.paint();
  };

  // --- Window bookkeeping ---------------------------------------------------

  private reveal(win: Win) {
    win.shown = true;
    if (win.parts) win.parts.root.style.visibility = 'visible';
  }

  private hide(win: Win) {
    win.shown = false;
    win.leaving = null;
    if (win.parts) win.parts.root.style.visibility = 'hidden';
    this.blank(win, null);
  }

  /** Blank the icon a window is standing in for, and restore the last one. */
  private blank(win: Win, icon: HTMLElement | null) {
    if (win.away && win.away !== icon) win.away.style.visibility = '';
    if (icon) icon.style.visibility = 'hidden';
    win.away = icon;
  }

  private drop(win: Win) {
    this.blank(win, null);
    this.wins.delete(win.id);
    this.set({ windows: this.state.windows.filter((w) => w !== win.id) }, true);
  }

  private land(win: Win) {
    if (win.leaving === 'quit') this.drop(win);
    else this.hide(win);
  }

  private dockTravel(): number {
    return (this.layers?.dock.offsetHeight ?? 100) + 12 * this.metrics.u;
  }

  private applyOrder() {
    const { view, running, front, dockUp } = this.state;
    for (const win of this.wins.values()) {
      if (!win.parts) continue;
      const i = running.indexOf(win.id);
      const z = win.id === front ? (this.overDock ? 60 : 40) : win.leaving === 'quit' ? 39 : 10 + i;
      win.parts.root.style.zIndex = String(z);
    }
    if (this.layers) {
      // Over the cards in the switcher and over an app it was pulled up from;
      // under everything else, so a window can fly home across it.
      const above = view === 'switcher' || dockUp || this.overDock || this.dockLifted;
      this.layers.dock.style.zIndex = above ? '50' : '5';
    }
  }

  // --- Frames ---------------------------------------------------------------

  private wake() {
    if (!this.state.moving) this.set({ moving: true });
    if (this.raf) return;
    if (document.visibilityState === 'hidden') {
      this.finish();
      return;
    }
    this.still = reducedMotion();
    this.clock.reset();
    this.layers?.screen.setAttribute('data-moving', '');
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    const dt = this.clock.tick(now);
    this.raf = 0;

    this.home.step(dt);
    this.dock.step(dt);
    if (!this.scroll.settled) {
      const before = this.scroll.value;
      this.scroll.step(dt);
      this.ride(this.scroll.value - before);
    }
    let moving = !this.home.settled || !this.dock.settled || !this.scroll.settled;
    let visibly = !this.home.near || !this.dock.near || !this.scroll.near;
    for (const win of [...this.wins.values()]) {
      if (!win.shown) continue;
      win.step(dt);
      if (!win.near) visibly = true;
      if (!win.settled) moving = true;
      else if (win.leaving) this.land(win);
    }
    this.paint();
    const held = this.pan?.moved || (this.card && this.card.axis !== 'none');
    if (moving || held) {
      this.raf = requestAnimationFrame(this.frame);
      if (!visibly && !held) this.set({ moving: false });
    } else {
      this.finish();
    }
  };

  /** Cards ride the scroll position, whatever else they happen to be doing. */
  private ride(by: number) {
    if (!by) return;
    for (const id of this.state.running) {
      const cx = this.wins.get(id)?.cx;
      if (!cx) continue;
      cx.value += by;
      cx.target += by;
    }
  }

  /** Everything has arrived: tidy up, so nothing is composited for no reason. */
  private finish() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const { view, front } = this.state;
    this.home.jump(this.home.target);
    this.dock.jump(this.dock.target);
    this.ride(this.scroll.target - this.scroll.value);
    this.scroll.jump(this.scroll.target);
    for (const win of [...this.wins.values()]) {
      win.arrive();
      if (win.leaving) this.land(win);
      else if (view === 'home' || (view === 'app' && win.id !== front)) this.hide(win);
      // It is covering the Home Screen now, so the icon can have its place back.
      else this.blank(win, null);
    }
    this.overDock = false;
    this.dockLifted = false;
    this.applyOrder();
    this.layers?.screen.removeAttribute('data-moving');
    this.paint();
    this.set({ moving: false });
  }

  private paint() {
    const layers = this.layers;
    if (!layers) return;
    const { under } = this;
    // Search comes down onto the icons, so they are gone before it gets there.
    const clear = 1 - smooth(under, 0, 0.7);
    const h = clamp(this.home.value, 0, 1) * (1 - under);
    const seen = clamp(this.home.value, 0, 1) * clear;
    layers.home.style.opacity = seen.toFixed(3);
    layers.home.style.transform =
      this.still || (this.home.settled && h === 1)
        ? 'none'
        : `scale(${((0.9 + 0.1 * this.home.value) * (1 - 0.06 * under)).toFixed(4)})`;
    layers.home.style.visibility = seen < 0.004 ? 'hidden' : 'visible';
    // Once an app fills the screen there is nothing to see behind it, and
    // whatever is there shows through the soft edge of the rounded corners.
    const { view, front } = this.state;
    const win = front ? this.wins.get(front) : undefined;
    const covered = view === 'app' && !!win && this.fills(win);
    layers.screen.toggleAttribute('data-covered', covered);
    layers.blur.style.opacity = (1 - h).toFixed(3);
    layers.blur.style.visibility = covered || h > 0.996 ? 'hidden' : 'visible';
    const d = this.dock.value;
    layers.dock.style.transform =
      this.dock.settled && d === 1
        ? 'none'
        : `translate3d(0, ${((1 - d) * this.dockTravel()).toFixed(2)}px, 0)`;
    layers.dock.style.opacity = clear.toFixed(3);
    layers.dock.style.visibility = d < 0.004 || clear < 0.004 ? 'hidden' : 'visible';

    for (const win of this.wins.values()) if (win.shown) this.paintWindow(win);

    // Whatever the clock is on top of: the wallpaper and the panels are dark.
    const covering = view === 'app' && !!win && win.h.value > this.metrics.height * 0.93;
    const tone = covering && !this.state.panel ? (appById(front)?.statusBar ?? 'app') : 'light';
    if (layers.screen.dataset.tone !== tone) layers.screen.dataset.tone = tone;
  }

  /** Exactly where a full-screen app belongs, and staying there. */
  private fills(win: Win) {
    const { width: W, height: H } = this.metrics;
    return (
      win.settled &&
      win.w.value === W &&
      win.h.value === H &&
      Math.abs(win.cx.value - W / 2) < 0.01 &&
      Math.abs(win.cy.value - H / 2) < 0.01
    );
  }

  private paintWindow(win: Win) {
    const parts = win.parts;
    if (!parts) return;
    const { width: W, height: H, landscape } = this.metrics;
    const { root, frame, content, cover } = parts;
    root.style.visibility = win.shown ? 'visible' : 'hidden';
    const w = Math.max(1, win.w.value);
    const h = Math.max(1, win.h.value);
    const x = win.cx.value - w / 2;
    const y = win.cy.value - h / 2;
    const flat = this.fills(win);
    root.style.transform = flat ? 'none' : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    root.style.opacity = win.alpha.value >= 1 ? '1' : Math.max(0, win.alpha.value).toFixed(3);
    frame.style.width = `${w.toFixed(2)}px`;
    frame.style.height = `${h.toFixed(2)}px`;
    // The screen has corners of its own; two sets never line up.
    frame.style.borderRadius = flat ? '0' : `${Math.max(0, win.r.value).toFixed(2)}px`;
    const k = Math.max(w / W, h / H);
    const top = (h - H * k) * (landscape ? 0.5 : 0);
    content.style.transform = flat
      ? 'none'
      : `translate3d(${((w - W * k) / 2).toFixed(2)}px, ${top.toFixed(2)}px, 0) scale(${k.toFixed(5)})`;
    const c = clamp(win.cover.value, 0, 1);
    cover.style.visibility = c < 0.004 ? 'hidden' : 'inherit';
    if (c >= 0.004) {
      const s = Math.max(w, h) / COVER_SIZE;
      cover.style.opacity = c.toFixed(3);
      cover.style.transform = `translate3d(${((w - COVER_SIZE * s) / 2).toFixed(2)}px, ${(
        (h - COVER_SIZE * s) / 2
      ).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    }
  }
}

export const stage = new Stage();
