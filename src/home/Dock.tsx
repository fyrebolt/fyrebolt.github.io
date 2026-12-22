import { useState } from 'react';
import { appById, DOCK_APPS } from '../os/apps';
import { useOS } from '../os/hooks';
import AppIcon from './AppIcon';
import { LibraryGlyph } from './AppLibrary';

/** How many recent apps the right-hand end of the Dock remembers. */
const RECENTS = 3;

/**
 * Favourites, then a hairline, then whatever was used last, then the App
 * Library. A phone's Dock has only the favourites.
 */
export default function Dock({ compact, onLibrary }: { compact: boolean; onLibrary: () => void }) {
  const running = useOS((s) => s.running);
  const view = useOS((s) => s.view);
  const [recents, setRecents] = useState<readonly string[]>([]);

  // Opening an app makes it the most recent, but reshuffling the Dock at that
  // moment would yank the icon out from under the window growing out of it. The
  // Dock is off-screen while an app is up; catch up on the way back.
  if (view !== 'app' && !compact) {
    const next = running
      .filter((id) => !DOCK_APPS.some((a) => a.id === id))
      .slice(-RECENTS)
      .reverse();
    if (next.join() !== recents.join()) setRecents(next);
  }

  return (
    <nav className="dock-bar" aria-label="Dock">
      {DOCK_APPS.map((app) => (
        <AppIcon key={app.id} app={app} place="dock" label={false} />
      ))}
      {!compact && (
        <>
          {recents.length > 0 && <span className="dock-rule" aria-hidden />}
          {recents.map((id) => {
            const app = appById(id);
            return app && <AppIcon key={id} app={app} place="dock" label={false} />;
          })}
          <button className="icon" onClick={onLibrary} aria-label="App Library" title="App Library">
            <span className="icon-art">
              <LibraryGlyph />
            </span>
          </button>
        </>
      )}
    </nav>
  );
}
