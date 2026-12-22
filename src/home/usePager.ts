import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { clamp, project, rubberband, VelocityTracker } from '../os/gesture';
import { swallowClick } from '../os/links';
import { reducedMotion } from '../os/settings';
import { Spring } from '../os/spring';
import { stage } from '../os/stage';

/** How long one flick of a wheel holds the pages still for, in ms. */
const WHEEL_LOCK = 380;
/** Travel, in px, before a press on an icon counts as a swipe instead. */
const SLOP = 7;

/**
 * Swiping between Home Screen pages.
 *
 * Fingers and trackpads scroll natively, with scroll snapping — nothing written
 * in JavaScript feels as good as the platform's own. A mouse can't scroll by
 * dragging, though, and a mouse is what most visitors have, so that is done
 * here: grab a page anywhere, throw it, and a spring carries it to the nearest
 * one. A plain wheel turns one page per flick, and an arrow key one per press.
 */
export function usePager(ref: RefObject<HTMLDivElement | null>, count: number) {
  const [page, setPage] = useState(0);
  const pageRef = useRef(0);
  const countRef = useRef(count);
  const flight = useRef<{ raf: number; spring: Spring } | null>(null);

  const land = useCallback((i: number) => {
    pageRef.current = i;
    setPage(i);
  }, []);

  /** Move to page `i`, picking up from whatever speed it is moving at. */
  const goTo = useCallback(
    (i: number, velocity = 0) => {
      const el = ref.current;
      if (!el) return;
      const target = clamp(i, 0, countRef.current - 1);
      land(target);
      const track = el.firstElementChild as HTMLElement | null;
      if (flight.current) cancelAnimationFrame(flight.current.raf);
      const over = offset(track);
      const spring = new Spring(el.scrollLeft - over, 0.4);
      spring.to(target * el.clientWidth, { response: 0.42, damping: 1 }, velocity);
      el.style.scrollSnapType = 'none';

      const place = (x: number) => {
        const max = el.scrollWidth - el.clientWidth;
        el.scrollLeft = clamp(x, 0, max);
        const beyond = x < 0 ? -x : x > max ? max - x : 0;
        if (track) track.style.transform = beyond ? `translate3d(${beyond}px,0,0)` : '';
      };
      const done = () => {
        flight.current = null;
        if (track) track.style.transform = '';
        el.scrollLeft = target * el.clientWidth;
        el.style.scrollSnapType = '';
      };
      if (reducedMotion() || document.visibilityState === 'hidden') return done();

      let last = 0;
      const frame = (now: number) => {
        spring.step(last ? Math.min(0.034, (now - last) / 1000) : 1 / 60);
        last = now;
        if (spring.settled) return done();
        place(spring.value);
        flight.current = { raf: requestAnimationFrame(frame), spring };
      };
      flight.current = { raf: requestAnimationFrame(frame), spring };
    },
    [land, ref],
  );

  // Fewer pages than before (the window grew): don't be left past the end.
  useEffect(() => {
    countRef.current = count;
    const el = ref.current;
    if (!el) return;
    const realign = () => {
      if (flight.current) return;
      const next = Math.min(pageRef.current, count - 1);
      if (next !== pageRef.current) land(next);
      el.scrollLeft = next * el.clientWidth;
    };
    realign();
    const ro = new ResizeObserver(realign);
    ro.observe(el);
    return () => ro.disconnect();
  }, [count, land, ref]);

  // Native scrolling tells us which page it is on.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      if (flight.current) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      if (i !== pageRef.current) land(i);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [land, ref]);

  // The wheel.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lockedUntil = 0;
    const onWheel = (e: WheelEvent) => {
      // Sideways is a trackpad (or shift+wheel) and already scrolls natively.
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      // A scrollable page — the App Library on a phone — keeps its own wheel.
      const inner = (e.target as Element).closest?.('[data-scrolls]');
      if (inner && inner.scrollHeight > inner.clientHeight + 1) return;
      e.preventDefault();
      if (Math.abs(e.deltaY) < 6) return;
      const now = performance.now();
      if (now < lockedUntil) return;
      const next = clamp(pageRef.current + (e.deltaY > 0 ? 1 : -1), 0, countRef.current - 1);
      if (next === pageRef.current) return;
      lockedUntil = now + WHEEL_LOCK;
      goTo(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [goTo, ref]);

  // The arrow keys, wherever the focus happens to be, and Esc for the first page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = { ArrowLeft: -1, ArrowRight: 1, Escape: -pageRef.current }[e.key];
      if (!by) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const { view, panel } = stage.state;
      if (view !== 'home' || panel || isEditing(document.activeElement)) return;
      e.preventDefault();
      goTo(pageRef.current + by);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  // Dragging with a mouse.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const tracker = new VelocityTracker();
    let drag: { id: number; x: number; from: number; moved: boolean } | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const track = el.firstElementChild as HTMLElement | null;
      // Catch a page that is still moving.
      if (flight.current) cancelAnimationFrame(flight.current.raf);
      const caught = flight.current !== null;
      flight.current = null;
      tracker.reset();
      tracker.add(e.clientX, 0, e.timeStamp);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        from: el.scrollLeft - offset(track),
        moved: caught,
      };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      tracker.add(e.clientX, 0, e.timeStamp);
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < SLOP) return;
        drag.moved = true;
        // Start from here, so the page doesn't jump by the slop.
        drag.x = e.clientX;
        el.setPointerCapture(e.pointerId);
        el.style.scrollSnapType = 'none';
        el.classList.add('is-dragging');
        return;
      }
      const track = el.firstElementChild as HTMLElement | null;
      const max = el.scrollWidth - el.clientWidth;
      const x = drag.from - dx;
      el.scrollLeft = clamp(x, 0, max);
      const over = x < 0 ? -x : x > max ? max - x : 0;
      if (track) {
        track.style.transform = over
          ? `translate3d(${rubberband(over, el.clientWidth)}px,0,0)`
          : '';
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { moved } = drag;
      drag = null;
      if (!moved) return;
      el.classList.remove('is-dragging');
      const v = -tracker.at(e.timeStamp).x;
      const w = Math.max(1, el.clientWidth);
      const here = el.scrollLeft / w;
      // A throw turns one page, however hard; a slow drag goes to the nearest.
      const aimed = Math.round((el.scrollLeft + project(v, 0.992)) / w);
      goTo(clamp(aimed, Math.floor(here), Math.ceil(here)), v);
      swallowClick();
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [goTo, ref]);

  return { page, goTo };
}

/** Whether what is typed is going into something. */
export const isEditing = (el: Element | null) =>
  !!el?.closest('input, textarea, [contenteditable]');

/** How far past its end the strip of pages has been pulled. */
function offset(track: HTMLElement | null): number {
  const m = track?.style.transform.match(/translate3d\((-?[\d.]+)px/);
  return m ? Number(m[1]) : 0;
}
