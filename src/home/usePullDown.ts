import { useEffect, type RefObject } from 'react';
import { swallowClick } from '../os/links';
import { pulls } from '../os/pull';
import { stage } from '../os/stage';
import { isEditing } from './usePager';

/** Travel, in px, before it is decided which way a drag is going. Fingers roll. */
const SLOP = { mouse: 7, touch: 10 };
/** A pause this long, in ms, and the next turn of the wheel is a new one. */
const REST = 260;
/** How far a wheel has to be turned, in px. One notch is about a hundred. */
const TURN = 60;

const pull = pulls.search;

/**
 * The ways into Search from the Home Screen: pull down on it anywhere, scroll up
 * past its first page, or just start typing.
 *
 * Has to be called before usePager. Both listen to the same drags, and this one
 * takes the ones going down.
 */
export function usePullDown(
  ref: RefObject<HTMLElement | null>,
  onFirstPage: () => boolean,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let drag: { id: number; x: number; y: number; pulling: boolean } | null = null;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      // A page that scrolls by itself keeps its own drags.
      const inner = (e.target as Element).closest('[data-scrolls]');
      if (inner && inner.scrollHeight > inner.clientHeight + 1) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pulling: false };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.pulling) {
        const dx = Math.abs(e.clientX - drag.x);
        const dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? SLOP.mouse : SLOP.touch)) return;
        if (dy < dx) {
          drag = null;
          return;
        }
        drag.pulling = true;
        el.setPointerCapture(e.pointerId);
        pull.distance = Math.max(110, stage.metrics.height * 0.24);
        pull.start(e.clientY, e.timeStamp, true);
      }
      pull.move(e.clientY, e.timeStamp);
      e.stopImmediatePropagation();
    };
    const onEnd = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { pulling } = drag;
      drag = null;
      if (!pulling) return;
      if (e.type === 'pointerup' && pull.end(e.timeStamp) === 'open') stage.openPanel('search');
      else {
        pull.cancel();
        pull.to(false);
      }
      swallowClick();
    };

    let last = 0;
    let turned = 0;
    let fresh = false;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const now = performance.now();
      // Only a turn that began on the first page. One that has just arrived there
      // from the second is still running on.
      if (now - last > REST) {
        fresh = onFirstPage();
        turned = 0;
      }
      last = now;
      turned -= e.deltaY;
      if (fresh && turned > TURN) {
        fresh = false;
        stage.openPanel('search');
      }
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onEnd);
    el.addEventListener('pointercancel', onEnd);
    el.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onEnd);
      el.removeEventListener('pointercancel', onEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [ref, onFirstPage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { view, panel } = stage.state;
      if (view !== 'home' || panel || e.defaultPrevented || isEditing(document.activeElement)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        stage.openPanel('search');
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        stage.openPanel('search');
      }
      // The field has the keyboard by the time this letter is typed, so it goes in.
      else if (/^[\p{L}\p{N}]$/u.test(e.key)) stage.openPanel('search');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
