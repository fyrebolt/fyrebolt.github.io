import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import Dock from '../home/Dock';
import { homeGrid } from '../home/layout';
import Springboard from '../home/Springboard';
import AppWindow from './AppWindow';
import ControlCenter from './ControlCenter';
import { IconDefs } from './AppArt';
import { appById } from './apps';
import { isTouchscreen, useDevice } from './device';
import { followFullScreen } from './fullscreen';
import HomeHint from './HomeHint';
import HomeIndicator from './HomeIndicator';
import { useOS, useSettings } from './hooks';
import { followAppLink } from './links';
import { onNavigate, startRouter } from './router';
import Search from './Search';
import { stage } from './stage';
import StatusBar from './StatusBar';
import Switcher from './Switcher';
import { usePull } from './usePull';
import { wallpaperById } from './wallpapers';
import './os.css';

const HOME_TITLE = 'Hastin Chen';

export default function OS() {
  const { expanded, wallpaper, brightness } = useSettings();
  const metrics = useDevice(expanded);
  const { width, height, u, px, compact, mode, landscape, safe } = metrics;

  const screen = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const blur = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);

  // The visitor's own phone or tablet already has a status bar, right above
  // this one. Two clocks look like a mistake.
  const clock = !(mode === 'bleed' && isTouchscreen());
  const status = clock ? Math.max(24, Math.round(32 * u)) : safe.top;
  const grid = useMemo(
    () => homeGrid({ width, height, u, compact, status, safe, px }),
    [width, height, u, compact, status, safe, px],
  );

  useLayoutEffect(() => {
    if (!screen.current || !home.current || !blur.current || !dock.current) return;
    stage.attachLayers({
      screen: screen.current,
      home: home.current,
      blur: blur.current,
      dock: dock.current,
    });
    return () => stage.attachLayers(null);
  }, []);

  useLayoutEffect(() => stage.setMetrics(metrics), [metrics]);

  useEffect(() => {
    startRouter();
    return onNavigate(stage.followAddress);
  }, []);
  useEffect(followFullScreen, []);

  useTabIdentity(wallpaper);

  const windows = useOS((s) => s.windows);
  const view = useOS((s) => s.view);
  const dockUp = useOS((s) => s.dockUp);
  const panel = useOS((s) => s.panel);
  const corner = usePull('control');
  const paper = wallpaperById(wallpaper);

  const pager = useRef<{ count: number; goTo: (i: number) => void } | null>(null);
  const [library, setLibrary] = useState(false);
  const onPage = useCallback((page: number, count: number, goTo: (i: number) => void) => {
    pager.current = { count, goTo };
    setLibrary(page === count - 1);
  }, []);
  const openLibrary = useCallback(() => {
    stage.goHome();
    pager.current?.goTo(pager.current.count - 1);
  }, []);

  return (
    <div
      className="desk"
      data-mode={mode}
      style={
        {
          '--sw': `${width}px`,
          '--sh': `${height}px`,
          '--u': `${u}px`,
          '--px': `${px}px`,
          '--status': `${status}px`,
          '--safe-r': `${safe.right}px`,
          '--safe-b': `${safe.bottom}px`,
          '--safe-l': `${safe.left}px`,
          '--bezel': `${metrics.bezel}px`,
          '--r-outer': `${metrics.outerRadius}px`,
          '--r-screen': `${metrics.screenRadius}px`,
        } as CSSProperties
      }
    >
      <IconDefs />
      <div className="ipad" data-landscape={landscape || undefined}>
        <span className="ipad-glass" aria-hidden>
          <i className="ipad-camera" />
        </span>
        <div
          ref={screen}
          className="screen"
          data-view={view}
          data-compact={compact || undefined}
          data-status={clock || undefined}
          data-library={(library && view === 'home') || undefined}
          data-panel={panel ?? undefined}
          onClick={followAppLink}
          onPointerDownCapture={(e) => {
            // With the Dock up over an app, touching anything else puts it away.
            if (dockUp && !dock.current?.contains(e.target as Node)) stage.dismissDock();
          }}
        >
          <div className="wallpaper" style={{ backgroundImage: `url(${paper.blur})` }}>
            <picture key={paper.id}>
              <source srcSet={paper.avif} type="image/avif" />
              <img src={paper.webp} alt="" draggable={false} decoding="async" />
            </picture>
          </div>
          <div
            ref={blur}
            className="wallpaper-blur"
            style={{ backgroundImage: `url(${paper.blur})` }}
          />
          <main
            ref={home}
            className="home"
            aria-label="Home Screen"
            inert={view !== 'home' || panel !== null}
          >
            <Springboard grid={grid} compact={compact} onPage={onPage} />
          </main>
          <Switcher />
          {windows.map((id) => (
            <AppWindow key={id} id={id} />
          ))}
          <div ref={dock} className="dock" inert={(view === 'app' && !dockUp) || panel !== null}>
            <Dock compact={compact} onLibrary={openLibrary} />
          </div>
          <Search compact={compact} />
          <ControlCenter />
          <StatusBar />
          {!clock && <button className="corner" aria-label="Control Center" {...corner} />}
          <HomeIndicator />
          <HomeHint />
          {brightness < 1 && (
            <div className="dimmer" style={{ opacity: (1 - brightness) * 0.85 }} aria-hidden />
          )}
        </div>
      </div>
    </div>
  );
}

/** Keep the browser tab in step with what is on the screen. */
function useTabIdentity(wallpaper: string) {
  const front = useOS((s) => (s.view === 'app' ? s.front : null));
  useEffect(() => {
    const app = appById(front);
    document.title = app?.title ?? HOME_TITLE;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const color = app
      ? app.background.startsWith('var(')
        ? getComputedStyle(document.documentElement).getPropertyValue(app.background.slice(4, -1))
        : app.background
      : wallpaperById(wallpaper).edge;
    meta.content = color.trim();
  }, [front, wallpaper]);
}
