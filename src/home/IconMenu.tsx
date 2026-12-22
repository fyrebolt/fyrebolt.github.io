import { useEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { MenuGroup, MenuItem, Popover } from '../ios/Menu';
import AppArt from '../os/AppArt';
import type { AppDef } from '../os/apps';
import { isTouchscreen } from '../os/device';
import type { Rect } from '../os/layout';
import { quickPlaces } from '../os/search';
import { stage } from '../os/stage';
import './icon-menu.css';

/** An icon that is being held, and where it was at the time. */
export interface Held {
  screen: HTMLElement;
  rect: Rect;
  byKeyboard: boolean;
  /** The finger that did it, and is still down. */
  finger?: number;
}

/**
 * What holding an icon (or right-clicking it) offers: the places in the app worth
 * going straight to, and its address. Everything but the icon goes out of focus.
 */
export default function IconMenu({
  app,
  icon,
  held,
  onClose,
}: {
  app: AppDef;
  icon: RefObject<HTMLElement | null>;
  held: Held;
  onClose: () => void;
}) {
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const { rect, finger } = held;
  useSlide(layer, finger);
  const url = window.location.origin + app.route;
  const share = isTouchscreen() && 'share' in navigator;
  const places = quickPlaces(app.id);

  return createPortal(
    <div className="icon-menu" ref={setLayer}>
      <span
        className="icon-menu-art"
        style={{ left: rect.cx, top: rect.cy, width: rect.w, height: rect.h }}
      >
        <AppArt id={app.id} />
      </span>
      {layer && (
        <Popover anchor={icon} into={layer} focusFirst={held.byKeyboard} onClose={onClose}>
          {places.length > 0 && (
            <MenuGroup>
              {places.map((p) => (
                <MenuItem
                  key={p.id}
                  icon={p.glyph === 'github' ? undefined : p.glyph}
                  onSelect={() => stage.launch(app.id, { url: p.url, from: icon.current })}
                >
                  {p.title}
                </MenuItem>
              ))}
            </MenuGroup>
          )}
          <MenuGroup>
            <MenuItem
              icon="external-link"
              onSelect={() => window.open(app.route, '_blank', 'noopener')}
            >
              Open in New Tab
            </MenuItem>
            {share ? (
              <MenuItem
                icon="share"
                onSelect={() => {
                  // Changing their mind about it is not a failure.
                  navigator.share({ title: app.title, url }).catch(() => {});
                }}
              >
                Share App
              </MenuItem>
            ) : (
              <MenuItem
                icon="link"
                onSelect={() => {
                  navigator.clipboard?.writeText(url).catch(() => {});
                }}
              >
                Copy Link
              </MenuItem>
            )}
          </MenuGroup>
        </Popover>
      )}
    </div>,
    held.screen,
  );
}

/**
 * The finger that brought the menu up can go straight on to something in it, and
 * choose that by letting go. Until it does, it is no use to anything else: the
 * Home Screen would take it for a pull.
 */
function useSlide(menu: HTMLElement | null, finger?: number) {
  useEffect(() => {
    if (!menu || finger === undefined) return;
    let at: [number, number] | null = null;
    let over: HTMLElement | null = null;
    const point = (item: HTMLElement | null) => {
      if (item === over) return;
      over?.removeAttribute('data-over');
      item?.setAttribute('data-over', '');
      over = item;
    };
    // Also when it hasn't moved: the menu may still be growing under it.
    const look = () => {
      if (!at) return;
      const item = document
        .elementFromPoint(...at)
        ?.closest<HTMLElement>('.menu-item:not(:disabled)');
      point(item && menu.contains(item) ? item : null);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      e.stopPropagation();
      at = [e.clientX, e.clientY];
      look();
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId !== finger) return;
      e.stopPropagation();
      stop();
      look();
      const chosen = over;
      point(null);
      if (e.type === 'pointerup') chosen?.click();
    };
    const stop = () => {
      menu.removeEventListener('animationend', look);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onEnd, true);
      window.removeEventListener('pointercancel', onEnd, true);
    };
    menu.addEventListener('animationend', look);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onEnd, true);
    window.addEventListener('pointercancel', onEnd, true);
    return stop;
  }, [menu, finger]);
}
