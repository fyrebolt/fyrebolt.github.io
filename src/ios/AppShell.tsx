import { useEffect, useRef, useState, type ReactNode } from 'react';
import Scroll from './Scroll';
import './appshell.css';

/**
 * An app's page: a navigation bar along the top, and under it a scrolling body
 * that starts with the title written large. Scroll the title away and it turns
 * up small in the bar, which is also when the bar gets a background.
 *
 * There is no Home button on it. The iPad has one of those for every app.
 */
export default function AppShell({
  title,
  eyebrow,
  large = true,
  titleAfter = large ? 34 : 0,
  left,
  right,
  children,
  maxWidth = 960,
  plain = false,
}: {
  title: string;
  /** A small line over the large title. */
  eyebrow?: ReactNode;
  /** False for an app whose page has its own opening; the bar then names it. */
  large?: boolean;
  /** How far down the page to scroll, in px, before the bar takes up the title. */
  titleAfter?: number;
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  maxWidth?: number;
  /** A white page, for content that isn't in groups. */
  plain?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [titled, setTitled] = useState(titleAfter === 0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const read = () => {
      setScrolled(el.scrollTop > (large ? titleAfter : 6));
      setTitled(titleAfter === 0 || el.scrollTop > titleAfter);
    };
    read();
    el.addEventListener('scroll', read, { passive: true });
    return () => el.removeEventListener('scroll', read);
  }, [large, titleAfter]);

  return (
    <div
      className="shell"
      data-plain={plain || undefined}
      data-large={large || undefined}
      data-scrolled={scrolled || undefined}
      data-titled={titled || undefined}
    >
      <header className="nav">
        <div className="nav-side">{left}</div>
        <div className="nav-title" aria-hidden={large}>
          {title}
        </div>
        <div className="nav-side nav-right">{right}</div>
      </header>
      <Scroll className="shell-scroll" ref={scroller} tabIndex={-1}>
        <main className="shell-body" style={{ maxWidth }}>
          {eyebrow && <p className="shell-eyebrow">{eyebrow}</p>}
          {large && <h1 className="shell-title">{title}</h1>}
          {children}
        </main>
      </Scroll>
    </div>
  );
}
