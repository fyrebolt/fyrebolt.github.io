import { useLayoutEffect, useState, type RefObject } from 'react';
import { stage } from '../os/stage';

/**
 * Whether something that fills its window is at least so many px across. The
 * window fills the screen, so the first guess is a good one, and it is settled
 * before anything is painted either way.
 */
export function useWide(ref: RefObject<HTMLElement | null>, least: number): boolean {
  const [wide, setWide] = useState(() => stage.metrics.width >= least);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWide(el.clientWidth >= least);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, least]);
  return wide;
}
