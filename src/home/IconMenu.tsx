import { useState, type RefObject } from 'react';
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
  const { rect } = held;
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
