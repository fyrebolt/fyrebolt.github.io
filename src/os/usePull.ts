import { useRef, type PointerEvent } from 'react';
import { capture } from './capture';
import { pulls } from './pull';
import { stage, type Panel } from './stage';

/**
 * Handlers for anything a panel can be drawn down from, or pushed back up by:
 * drag it, or just click it.
 */
export function usePull(panel: Panel) {
  const pull = pulls[panel];
  const pointer = useRef<number | null>(null);
  const isOpen = () => stage.state.panel === panel;
  const settle = (open: boolean) => {
    if (open) stage.openPanel(panel);
    else stage.closePanel();
    // Said again, for when the answer is the state it was already in.
    pull.to(open);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || pointer.current !== null) return;
      pointer.current = e.pointerId;
      capture(e);
      pull.distance = Math.max(200, stage.metrics.height * 0.42);
      pull.start(e.clientY, e.timeStamp);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId === pointer.current) pull.move(e.clientY, e.timeStamp);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== pointer.current) return;
      pointer.current = null;
      const outcome = pull.end(e.timeStamp);
      settle(outcome === 'tap' ? !isOpen() : outcome === 'open');
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerId !== pointer.current) return;
      pointer.current = null;
      pull.cancel();
      settle(isOpen());
    },
    // Pointers are dealt with above; a keyboard's clicks come with no count.
    onClick: (e: { detail: number }) => {
      if (e.detail === 0) settle(!isOpen());
    },
  };
}
