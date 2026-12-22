import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { clamp, VelocityTracker } from '../os/gesture';
import { focusPage } from './focus';
import './push.css';

/** How close to the left edge a swipe back has to start, in px. */
const EDGE = 26;

/**
 * A page that slides in over another one, and back off it.
 *
 * What is underneath stays mounted, scroll position and all, so going back is
 * going back to exactly where you were. Swiping in from the left edge drags the
 * page off with the finger, as it does everywhere on iOS.
 */
export default function Push({
  page,
  onBack,
  children,
}: {
  /** What to show on top. Null for nothing. */
  page: ReactNode;
  onBack: () => void;
  children: ReactNode;
}) {
  const open = page !== null;
  // Someone who came by a link straight to the page finds it already there.
  const [arriving, setArriving] = useState(open);
  // The page on its way out has to be drawn until it is gone.
  const [last, setLast] = useState<ReactNode>(page);
  const [leaving, setLeaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open && page !== last) setLast(page);
  if (open !== wasOpen) {
    setWasOpen(open);
    setLeaving(!open);
    setArriving(false);
  }

  const root = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  // The page underneath goes inert, so the keyboard has to come along. Going back
  // takes it back to the row it left from.
  useEffect(() => {
    if (!open || !over.current) return;
    const from = document.activeElement;
    focusPage(over.current);
    return () => {
      if (from instanceof HTMLElement) from.focus({ preventScroll: true });
    };
  }, [open]);
  const drag = useRef<{ id: number; x: number; w: number; on: boolean } | null>(null);
  const tracker = useRef(new VelocityTracker());
  const pull = (p: number | null) => {
    const el = root.current;
    if (!el) return;
    if (p === null) {
      el.removeAttribute('data-pulling');
      el.style.removeProperty('--pull');
    } else {
      el.setAttribute('data-pulling', '');
      el.style.setProperty('--pull', p.toFixed(4));
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!open || e.pointerType === 'mouse' || drag.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX - box.left > EDGE) return;
    tracker.current.reset();
    tracker.current.add(e.clientX, 0, e.timeStamp);
    drag.current = { id: e.pointerId, x: e.clientX, w: box.width, on: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    tracker.current.add(e.clientX, 0, e.timeStamp);
    const dx = e.clientX - d.x;
    if (!d.on) {
      if (dx < 8) return;
      d.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    pull(clamp(dx / d.w, 0, 1));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.on) return;
    const far = (e.clientX - d.x) / d.w;
    const v = tracker.current.at(e.timeStamp).x;
    pull(null);
    if (e.type === 'pointerup' && v > -80 && (far > 0.45 || v > 420)) onBack();
  };

  return (
    <div
      ref={root}
      className="push"
      data-open={open || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="push-under" inert={open}>
        {children}
      </div>
      {(open || leaving) && (
        <div
          ref={over}
          tabIndex={-1}
          className="push-over"
          data-leaving={leaving || undefined}
          data-arriving={arriving || undefined}
          inert={!open}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && leaving) setLeaving(false);
          }}
        >
          {open ? page : last}
        </div>
      )}
    </div>
  );
}
