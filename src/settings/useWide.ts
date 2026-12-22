import { useLayoutEffect, useState, type RefObject } from 'react';

/** Whether something is at least so many px across. Settled before it is first painted. */
export function useWide(ref: RefObject<HTMLElement | null>, least: number): boolean {
  const [wide, setWide] = useState(false);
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
