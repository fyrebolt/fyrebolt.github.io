import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import type { PDFPageProxy } from 'pdfjs-dist';
import Scroll from '../ios/Scroll';
import { reducedMotion } from '../os/settings';
import { drawPage } from './pdf';

/** The widest the page is ever shown; see .reader-page in printer.css. */
const MAX_READER_CSS_WIDTH = 880;

/**
 * The printed page, picked up and held close enough to read. It grows out of
 * the sheet in the printer and goes back to it.
 */
export default function Reader({
  page,
  preview,
  origin,
  active,
  right,
  onClose,
}: {
  page: PDFPageProxy;
  /** The small rendering already on screen, to stand in while the sharp one is drawn. */
  preview: RefObject<HTMLCanvasElement | null>;
  /** Where the page is lying in the printer. */
  origin: () => DOMRect | undefined;
  active: boolean;
  right: ReactNode;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  const fly = useCallback(
    (to: 'open' | 'closed') => {
      const el = sheet.current;
      const a = origin();
      const b = el?.getBoundingClientRect();
      if (!el || !a || !b?.width || reducedMotion()) return null;
      const away = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`;
      const easing = getComputedStyle(el).getPropertyValue('--ease-spring').trim();
      const frames = [{ transform: away }, { transform: 'none' }];
      root.current?.toggleAttribute('data-leaving', to === 'closed');
      return el.animate(to === 'open' ? frames : frames.reverse(), {
        duration: to === 'open' ? 560 : 420,
        easing: easing || 'ease-out',
        fill: 'both',
      });
    },
    [origin],
  );

  useLayoutEffect(() => {
    const el = sheet.current;
    const small = preview.current;
    if (!el || !small) return;
    // A blown-up copy of what is already there, until the real thing is ready.
    el.width = small.width;
    el.height = small.height;
    el.getContext('2d')?.drawImage(small, 0, 0);
    const anim = fly('open');
    let gone = false;
    drawPage(page, el, MAX_READER_CSS_WIDTH, () => gone).catch((e: unknown) => {
      console.error('Failed to render résumé PDF', e);
    });
    return () => {
      gone = true;
      anim?.cancel();
    };
  }, [fly, page, preview]);

  useEffect(() => scroller.current?.focus({ preventScroll: true }), []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const anim = fly('closed');
    if (anim) anim.onfinish = onClose;
    else onClose();
  }, [fly, onClose]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, close]);

  return (
    <div
      ref={root}
      className="shell reader"
      data-scrolled
      data-titled
      role="dialog"
      aria-label="Résumé"
    >
      <header className="nav">
        <div className="nav-side">
          <button className="ios-btn ios-btn-ghost" onClick={close}>
            Done
          </button>
        </div>
        <div className="nav-title">Résumé</div>
        <div className="nav-side nav-right">{right}</div>
      </header>
      <Scroll
        ref={scroller}
        className="shell-scroll reader-scroll"
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <canvas ref={sheet} className="reader-page" role="img" aria-label="Résumé, page 1" />
      </Scroll>
    </div>
  );
}
