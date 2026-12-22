import { useRef, type PointerEvent } from 'react';
import { capture } from './capture';
import { useOS } from './hooks';
import { stage } from './stage';

/**
 * The bar at the bottom of every app, and the strip of screen edge around it.
 *
 *   swipe up            home
 *   swipe up and hold   every open app
 *   swipe along it      the app before, or after
 *   a short swipe up    the Dock, over the app
 *
 * It is also a button, so a mouse can click it and a keyboard can reach it.
 */
export default function HomeIndicator() {
  const view = useOS((s) => s.view);
  const dragging = useOS((s) => s.dragging);
  const pointer = useRef<number | null>(null);

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || pointer.current !== null) return;
    // With something drawn down over the screen, the first swipe sends it back.
    if (stage.state.panel) return stage.closePanel();
    pointer.current = e.pointerId;
    capture(e);
    const at = stage.toLocal(e);
    stage.panStart(at.x, at.y, e.timeStamp);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== pointer.current) return;
    const at = stage.toLocal(e);
    stage.panMove(at.x, at.y, e.timeStamp);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    const at = stage.toLocal(e);
    const tapped = stage.panEnd(at.x, at.y, e.timeStamp);
    if (tapped && view !== 'home') stage.goHome();
  };
  const cancel = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    stage.panCancel();
  };

  return (
    <button
      className="indicator"
      data-on={view === 'app' && !dragging ? '' : undefined}
      aria-label={
        view === 'home' ? 'Show open apps' : 'Home. Press the up arrow for the app switcher.'
      }
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      // Pointers are dealt with above; this is the keyboard and screen readers,
      // whose clicks arrive with no click count.
      onClick={(e) => {
        if (e.detail !== 0) return;
        if (stage.state.panel) stage.closePanel();
        else if (view === 'home') stage.openSwitcher();
        else stage.goHome();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') stage.openSwitcher();
        // Those two turn the pages there.
        else if (view === 'home') return;
        else if (e.key === 'ArrowLeft') stage.step(-1);
        else if (e.key === 'ArrowRight') stage.step(1);
        else return;
        e.preventDefault();
      }}
    >
      <span className="indicator-bar" />
    </button>
  );
}
