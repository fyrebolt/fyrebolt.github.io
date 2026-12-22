import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import AppArt from '../os/AppArt';
import type { AppDef } from '../os/apps';
import { useIcon } from '../os/hooks';
import { isPlainClick } from '../os/links';
import { stage, type IconPlace } from '../os/stage';
import IconMenu, { type Held } from './IconMenu';

/** How long a finger rests on an icon before it means something else, in ms. */
const HOLD = 420;
/** And how far it may wander meanwhile, in px. */
const WANDER = 8;

/**
 * An app's icon, wherever one is drawn. It is a real link to the app's own
 * address, so it can be opened in a new tab, copied, or middle-clicked like any
 * other; a plain click opens the app in place instead. Holding it, or a
 * right-click, brings up its menu.
 */
export default function AppIcon({
  app,
  place,
  label = true,
}: {
  app: AppDef;
  place: IconPlace;
  label?: boolean;
}) {
  const art = useIcon<HTMLSpanElement>(app.id, place);
  const link = useRef<HTMLAnchorElement>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  /** The finger that opened the menu is still down. Lifting it isn't a tap. */
  const spent = useRef(false);
  const prefetch = () => void stage.load(app.id);

  const release = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
  };
  useEffect(() => release, []);

  const hold = (byKeyboard = false) => {
    release();
    const screen = art.current?.closest<HTMLElement>('.screen');
    if (!screen || !art.current) return;
    const s = screen.getBoundingClientRect();
    const r = art.current.getBoundingClientRect();
    setHeld({
      screen,
      byKeyboard,
      rect: {
        cx: r.left + r.width / 2 - s.left,
        cy: r.top + r.height / 2 - s.top,
        w: r.width,
        h: r.height,
        r: 0,
      },
    });
  };

  const down = (e: PointerEvent) => {
    prefetch();
    spent.current = false;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    press.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        spent.current = true;
        hold();
      }, HOLD),
    };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > WANDER) release();
  };
  const click = (e: MouseEvent) => {
    if (spent.current) {
      spent.current = false;
      e.preventDefault();
      return;
    }
    if (!isPlainClick(e)) return;
    e.preventDefault();
    stage.launch(app.id, { from: art.current });
  };

  return (
    <>
      <a
        ref={link}
        className="icon"
        href={app.route}
        draggable={false}
        aria-label={app.label}
        aria-haspopup="menu"
        title={label ? undefined : app.label}
        onPointerEnter={prefetch}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onFocus={prefetch}
        onContextMenu={(e) => {
          e.preventDefault();
          // Holding a finger down says this too, on some phones.
          if (!held && !spent.current) hold(e.button !== 2 && !press.current);
        }}
        onClick={click}
      >
        <span ref={art} className="icon-art">
          <AppArt id={app.id} />
        </span>
        {label && <span className="icon-label">{app.label}</span>}
      </a>
      {held && (
        <IconMenu
          app={app}
          icon={art}
          held={held}
          onClose={() => {
            if (held.byKeyboard) link.current?.focus({ preventScroll: true });
            setHeld(null);
          }}
        />
      )}
    </>
  );
}
