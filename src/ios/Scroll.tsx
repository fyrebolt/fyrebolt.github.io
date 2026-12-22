import { useEffect, useImperativeHandle, useRef, type HTMLAttributes, type Ref } from 'react';
import { follow } from './scrollbar';
import './scroll.css';

/**
 * Something that scrolls, with the iPad's own bar for it: a thin one that lies over
 * the page and shows only while the page moves. A Mac's would do. Windows', though,
 * takes a strip off the side of the page, which leaves everything on it a little off
 * centre, and runs all the way up past the battery.
 *
 * `scroll-padding` says how much of each end lies behind something, and the bar keeps
 * to the rest. It goes in next to the scroller, so their parent has to be positioned.
 */
export default function Scroll({
  ref,
  sideways = false,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  /** For something that scrolls both ways. */
  sideways?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const down = useRef<HTMLDivElement>(null);
  const across = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => scroller.current!, []);

  useEffect(() => {
    if (scroller.current && down.current) return follow(scroller.current, down.current, across.current);
  }, [sideways]);

  return (
    <>
      <div ref={scroller} data-scroll="" {...rest}>
        {children}
      </div>
      <div ref={down} className="scrollbar" aria-hidden="true" />
      {sideways && <div ref={across} className="scrollbar" data-sideways aria-hidden="true" />}
    </>
  );
}
