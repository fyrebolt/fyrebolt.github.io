import { useRef, type ComponentType } from 'react';
import { Back } from '../ios';
import AppShell from '../ios/AppShell';
import Glyph from '../ios/Glyph';
import Push from '../ios/Push';
import { useAppPage } from '../os/hooks';
import { isPlainClick } from '../os/links';
import { navigate } from '../os/router';
import AboutPage from './AboutPage';
import DisplayPage from './DisplayPage';
import GesturesPage from './GesturesPage';
import MotionPage from './MotionPage';
import { SETTINGS_PAGES, type SettingsPage } from './pages';
import SoundsPage from './SoundsPage';
import { useWide } from './useWide';
import WallpaperPage from './WallpaperPage';
import './settings.css';

const BODIES: Record<string, ComponentType> = {
  display: DisplayPage,
  wallpaper: WallpaperPage,
  sounds: SoundsPage,
  motion: MotionPage,
  gestures: GesturesPage,
  about: AboutPage,
};

/** Room for the list and a page side by side, in px. */
const SPLIT = 720;

/**
 * What this iPad can be told to do differently. On anything wide enough the
 * list stays put and the page beside it changes; on a phone, each page slides in
 * over the list.
 */
export default function SettingsApp() {
  const ref = useRef<HTMLDivElement>(null);
  const wide = useWide(ref, SPLIT);
  const { page, open, close } = useAppPage('/settings/');
  const chosen = SETTINGS_PAGES.find((p) => p.id === page) ?? null;
  const shown = chosen ?? SETTINGS_PAGES[0];

  return (
    <div className="settings" ref={ref} data-wide={wide || undefined}>
      {wide ? (
        <>
          <aside className="settings-side">
            <List
              current={shown.id}
              // Looking around in here isn't going anywhere: Back should leave.
              onChoose={(id) => navigate(`/settings/#${id}`, { replace: true })}
            />
          </aside>
          <section className="settings-main" aria-label={shown.title}>
            <Page key={shown.id} page={shown} />
          </section>
        </>
      ) : (
        <Push page={chosen && <Page key={chosen.id} page={chosen} onBack={close} />} onBack={close}>
          <List onChoose={open} />
        </Push>
      )}
    </div>
  );
}

function Page({ page, onBack }: { page: SettingsPage; onBack?: () => void }) {
  const Body = BODIES[page.id];
  return (
    <AppShell
      title={page.title}
      large={false}
      maxWidth={680}
      left={onBack && <Back to="Settings" onClick={onBack} />}
    >
      <Body />
    </AppShell>
  );
}

const SECTIONS = [
  ['display', 'wallpaper', 'sounds', 'motion'],
  ['gestures', 'about'],
].map((ids) => SETTINGS_PAGES.filter((p) => ids.includes(p.id)));

function List({ current, onChoose }: { current?: string; onChoose: (id: string) => void }) {
  return (
    <AppShell title="Settings">
      <a className="settings-who" href="/about/">
        <span className="settings-avatar" aria-hidden>
          HC
        </span>
        <span>
          <b>Hastin Chen</b>
          <small>About Me, Résumé and more</small>
        </span>
        <Glyph name="chevron-right" size={16} weight={2.6} />
      </a>
      <nav aria-label="Settings">
        {SECTIONS.map((pages) => (
          <div className="ios-card settings-list" key={pages[0].id}>
            {pages.map((p) => (
              <a
                key={p.id}
                className="ios-row"
                href={`/settings/#${p.id}`}
                aria-current={p.id === current ? 'page' : undefined}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  onChoose(p.id);
                }}
              >
                <span className="settings-tile" style={{ background: p.tint }}>
                  <Glyph name={p.glyph} size={19} weight={2.1} />
                </span>
                <span className="settings-name">{p.title}</span>
                {!current && <Glyph name="chevron-right" size={16} weight={2.6} />}
              </a>
            ))}
          </div>
        ))}
      </nav>
    </AppShell>
  );
}
