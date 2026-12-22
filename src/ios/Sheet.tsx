import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { VelocityTracker } from '../os/gesture';
import { useApp } from '../os/hooks';
import Glyph from './Glyph';
import Scroll from './Scroll';
import './sheet.css';

/**
 * A card that comes up over the app, for one thing at a time. The button, the
 * Escape key, a click beside it and a swipe down all put it away again; it is
 * gone, and `onClose` called, once it has left.
 *
 * It belongs to the app's window, not to the page: leave the app with a sheet up
 * and it is still up when you come back.
 */
export default function Sheet({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const { overlay, active } = useApp();
  const card = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const close = useCallback(() => setLeaving(true), []);

  // The app underneath can be seen but not used, by keyboard included.
  useEffect(() => {
    if (!overlay) return;
    const from = document.activeElement;
    const release = holdStill(overlay);
    card.current?.focus({ preventScroll: true });
    return () => {
      release();
      if (from instanceof HTMLElement) from.focus({ preventScroll: true });
    };
  }, [overlay]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, close]);

  const drag = useRef<{ id: number; y: number; h: number } | null>(null);
  const [tracker] = useState(() => new VelocityTracker());
  const pull = (px: number | null) => {
    const el = card.current;
    if (!el) return;
    el.toggleAttribute('data-pulling', px !== null);
    if (px === null) el.style.removeProperty('--pull');
    else el.style.setProperty('--pull', `${px}px`);
  };
  const onDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    drag.current = { id: e.pointerId, y: e.clientY, h: card.current?.offsetHeight ?? 400 };
    tracker.reset();
    tracker.add(0, e.clientY, e.timeStamp);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    tracker.add(0, e.clientY, e.timeStamp);
    const dy = e.clientY - drag.current.y;
    pull(dy > 0 ? dy : dy * 0.12);
  };
  const onUp = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    const speed = tracker.at(e.timeStamp).y;
    const away =
      e.type === 'pointerup' && speed > -80 && (e.clientY - d.y > d.h * 0.35 || speed > 520);
    // On its way out it leaves from where it was let go of.
    if (away) close();
    else pull(null);
  };

  if (!overlay) return null;
  return createPortal(
    <div
      className="sheet-veil"
      data-leaving={leaving || undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onAnimationEnd={(e) => {
        if (leaving && e.target === card.current) onClose();
      }}
    >
      <div
        ref={card}
        className="sheet"
        data-wide={wide || undefined}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <h2>{title}</h2>
          <button className="nav-icon" onClick={close} aria-label="Close">
            <Glyph name="x" size={18} weight={2.4} />
          </button>
        </header>
        <Scroll className="sheet-body">
          {typeof children === 'function' ? children(close) : children}
        </Scroll>
      </div>
    </div>,
    overlay,
  );
}

/** How many sheets are up over each app. */
const held = new WeakMap<Element, number>();

function holdStill(overlay: HTMLElement): () => void {
  const app = overlay.parentElement?.querySelector<HTMLElement>(':scope > .app');
  if (!app) return () => {};
  const add = (n: number) => {
    const now = (held.get(app) ?? 0) + n;
    held.set(app, now);
    app.inert = now > 0;
  };
  add(1);
  return () => add(-1);
}
