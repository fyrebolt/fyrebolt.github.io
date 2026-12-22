import { useEffect, useRef, type PointerEvent } from 'react';
import AppArt from './AppArt';
import { appById } from './apps';
import { useOS } from './hooks';
import { stage } from './stage';

/**
 * What the App Switcher adds on top of the windows themselves: the backdrop
 * that catches everything between the cards. The cards are the real windows,
 * still running, moved there by the stage; each wears a <CardHandle>.
 */
export default function Switcher() {
  const view = useOS((s) => s.view);
  const empty = useOS((s) => s.running.length === 0);
  const on = view === 'switcher';

  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      stage.goHome();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on]);

  const handlers = useCardGestures(null, () => stage.goHome());
  if (!on) return null;
  return (
    <div className="switcher" {...handlers} aria-label="App Switcher">
      {empty && <p className="switcher-empty">No Recent Apps</p>}
    </div>
  );
}

/** Covers a window while it is a card: tap to open, flick up to close. */
export function CardHandle({ id }: { id: string }) {
  const on = useOS((s) => s.view === 'switcher');
  const first = useOS((s) => s.view === 'switcher' && s.front === id);
  const ref = useRef<HTMLButtonElement>(null);
  const app = appById(id);
  const handlers = useCardGestures(id, () => stage.launch(id));

  useEffect(() => {
    if (first) ref.current?.focus({ preventScroll: true });
  }, [first]);

  if (!on || !app) return null;
  return (
    <>
      <span className="card-title" aria-hidden>
        <span className="card-icon">
          <AppArt id={id} />
        </span>
        {app.label}
      </span>
      <button
        ref={ref}
        className="card-hit"
        aria-label={`${app.label}. Press Delete to close.`}
        {...handlers}
        onFocus={() => stage.showCard(id)}
        onClick={(e) => {
          // Pointers are handled above; this is the keyboard's Enter.
          if (e.detail === 0) stage.launch(id);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Delete' && e.key !== 'Backspace') return;
          e.preventDefault();
          stage.quit(id);
        }}
      />
    </>
  );
}

function useCardGestures(id: string | null, onTap: () => void) {
  const pointer = useRef<number | null>(null);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || pointer.current !== null) return;
      pointer.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = stage.toLocal(e);
      stage.cardStart(id, at.x, at.y, e.timeStamp);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== pointer.current) return;
      const at = stage.toLocal(e);
      stage.cardMove(at.x, at.y, e.timeStamp);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== pointer.current) return;
      pointer.current = null;
      if (stage.cardEnd(e.timeStamp)) onTap();
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== pointer.current) return;
      pointer.current = null;
      stage.cardCancel();
    },
    onWheel: (e: React.WheelEvent) => {
      stage.scrollBy(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? -e.deltaX : -e.deltaY);
    },
  };
}
