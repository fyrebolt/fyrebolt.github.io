import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import GitHubMark from '../ios/GitHubMark';
import Glyph, { type GlyphName } from '../ios/Glyph';
import { appById } from './apps';
import { canFillScreen, setFullScreen } from './fullscreen';
import { clamp, rubberband } from './gesture';
import { useOS, useSettings } from './hooks';
import { isPlainClick } from './links';
import { pulls } from './pull';
import {
  DIMMEST,
  prefersDark,
  prefersLessMotion,
  resolvedTheme,
  setSettings,
  setSilent,
} from './settings';
import { stage } from './stage';
import { usePull } from './usePull';
import { WALLPAPERS, wallpaperById } from './wallpapers';
import './control.css';

const pull = pulls.control;

/**
 * Drawn down from the top right corner. Every control on it does what it says:
 * anything a web page has no say in, like the Wi-Fi, isn't here.
 */
export default function ControlCenter() {
  const open = useOS((s) => s.panel === 'control');
  const view = useOS((s) => s.view);
  const { brightness, volume, wallpaper, expanded, reduceMotion } = useSettings();
  const dark = resolvedTheme() === 'dark';
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const veil = usePull('control');

  useLayoutEffect(() => {
    pull.attach(root.current);
    return () => pull.attach(null);
  }, []);
  useLayoutEffect(() => pull.to(open), [open]);

  // The keyboard goes in with it, and back to where it was afterwards. After a
  // click that is the app behind, which sees to it; with Tab it was the battery.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const byKeyboard = before?.matches(':focus-visible');
    const { view, front } = stage.state;
    grid.current?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      stage.closePanel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      const now = stage.state;
      if (!byKeyboard || now.panel || now.view !== view || now.front !== front) return;
      // Once the app has had its turn, or it would only take it back.
      queueMicrotask(() => before?.focus({ preventScroll: true }));
    };
  }, [open]);

  const paper = wallpaperById(wallpaper);
  const turn = (by: number) => {
    const i = WALLPAPERS.indexOf(paper) + by + WALLPAPERS.length;
    setSettings({ wallpaper: WALLPAPERS[i % WALLPAPERS.length].id });
  };
  /** Says what a picture-only control is while it is pointed at. */
  const named = (text: string) => ({
    'aria-label': text,
    onPointerEnter: () => setNote(text),
    onPointerLeave: () => setNote(null),
    onFocus: () => setNote(text),
    onBlur: () => setNote(null),
  });

  return (
    <div
      ref={root}
      className="control"
      role="dialog"
      aria-label="Control Center"
      aria-hidden={!open}
      inert={!open}
    >
      <div className="control-veil" {...veil}>
        <i />
        <i />
        <i />
      </div>
      <div className="control-grid" ref={grid} tabIndex={-1}>
        <div className="cc cc-four" style={row(0)}>
          <Toggle
            glyph="moon"
            tint="#5e5ce6"
            on={dark}
            // Back in step with the visitor's own system counts as following it again.
            onChange={(on) =>
              setSettings({ theme: on === prefersDark() ? 'auto' : on ? 'dark' : 'light' })
            }
            {...named('Dark Mode')}
          />
          {canFillScreen() ? (
            <Toggle
              glyph={expanded ? 'minimize-2' : 'maximize-2'}
              tint="#0a84ff"
              on={expanded}
              onChange={setFullScreen}
              {...named('Full Screen')}
            />
          ) : (
            <Launch id="settings" className="cc-round" {...named('Settings')}>
              <Glyph name="settings" size="48%" />
            </Launch>
          )}
          <Toggle
            glyph="blend"
            tint="#30b651"
            on={reduceMotion || prefersLessMotion()}
            onChange={(on) => setSettings({ reduceMotion: on })}
            {...named('Reduce Motion')}
          />
          <Toggle
            glyph={volume ? 'bell' : 'bell-off'}
            tint="#ff453a"
            on={volume === 0}
            onChange={setSilent}
            {...named('Silent Mode')}
          />
        </div>

        <div className="cc cc-paper" style={row(0)}>
          <img src={paper.blur} alt="" draggable={false} />
          <img src={paper.small} alt="" draggable={false} key={paper.id} />
          <span>
            <strong>{paper.label}</strong>
            Wallpaper
          </span>
          <button onClick={() => turn(-1)} aria-label="Previous wallpaper">
            <Glyph name="chevron-left" size="100%" weight={2.6} />
          </button>
          <i aria-hidden>
            {WALLPAPERS.map((w) => (
              <b key={w.id} data-on={w === paper || undefined} />
            ))}
          </i>
          <button onClick={() => turn(1)} aria-label="Next wallpaper">
            <Glyph name="chevron-right" size="100%" weight={2.6} />
          </button>
        </div>

        <button
          className="cc cc-circle"
          style={row(1)}
          onClick={() => stage.openPanel('search')}
          {...named('Search')}
        >
          <Glyph name="search" size="44%" weight={2.2} />
        </button>
        <button
          className="cc cc-circle"
          style={row(1)}
          onClick={() => (view === 'switcher' ? stage.closePanel() : stage.openSwitcher())}
          {...named('App Switcher')}
        >
          <Glyph name="gallery-horizontal-end" size="44%" />
        </button>

        <Level
          label="Brightness"
          value={(brightness - DIMMEST) / (1 - DIMMEST)}
          onChange={(v) => setSettings({ brightness: DIMMEST + v * (1 - DIMMEST) })}
          style={row(1)}
        >
          <Glyph name="sun-medium" size="46%" weight={2.4} filled style={{ color: '#ffb300' }} />
        </Level>
        <Level
          label="Volume"
          value={volume}
          onChange={(v) => setSettings({ volume: v })}
          style={row(1)}
        >
          <Glyph
            name={volume === 0 ? 'volume-x' : volume < 0.4 ? 'volume-1' : 'volume-2'}
            size="46%"
            weight={2.2}
            style={{ color: '#1e9bf0' }}
          />
        </Level>

        <Launch id="printer" className="cc cc-pill" style={row(2)}>
          <span className="cc-round">
            <Glyph name="printer" size="52%" />
          </span>
          Résumé
        </Launch>

        <Launch id="camera" className="cc cc-circle" style={row(3)} {...named('Camera')}>
          <Glyph name="camera" size="46%" />
        </Launch>
        <Launch id="game" className="cc cc-circle" style={row(3)} {...named('Drift')}>
          <Glyph name="gamepad-2" size="48%" />
        </Launch>
        <a
          className="cc cc-circle"
          style={row(3)}
          href="https://github.com/fyrebolt"
          target="_blank"
          rel="noopener noreferrer"
          {...named('GitHub')}
        >
          <GitHubMark size="46%" />
        </a>
        <Share className="cc cc-circle" style={row(3)} named={named} />

        <p className="control-note" data-on={note !== null || undefined} aria-hidden>
          {note}
        </p>
      </div>
    </div>
  );
}

/** Rows come down one after another, the lowest from the furthest. */
const row = (i: number) => ({ '--i': i }) as CSSProperties;

type Named = (text: string) => Record<string, unknown>;

function Toggle({
  glyph,
  tint,
  on,
  onChange,
  ...rest
}: {
  glyph: GlyphName;
  tint: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      className="cc-round"
      role="switch"
      aria-checked={on}
      style={{ '--tint': tint } as CSSProperties}
      onClick={() => onChange(!on)}
      {...rest}
    >
      <Glyph name={glyph} size="46%" weight={2.2} />
    </button>
  );
}

/** Opens an app. A real link, like the ones on the Home Screen. */
function Launch({
  id,
  children,
  ...rest
}: {
  id: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const app = appById(id);
  return (
    <a
      href={app?.route}
      onPointerEnter={() => void stage.load(id)}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        stage.launch(id);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

/** Hands over the address of whatever is on the screen, or copies it where there is no share sheet. */
function Share({
  named,
  className,
  style,
}: {
  named: Named;
  className: string;
  style: CSSProperties;
}) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(false), 1600);
    return () => window.clearTimeout(id);
  }, [done]);
  const share = async () => {
    const it = { title: document.title, url: window.location.href };
    try {
      if (navigator.share) return await navigator.share(it);
      await navigator.clipboard.writeText(it.url);
      setDone(true);
    } catch {
      /* changed their mind, or not allowed */
    }
  };
  return (
    <button
      className={className}
      style={style}
      onClick={() => void share()}
      {...named(done ? 'Link Copied' : 'Share This Page')}
    >
      <Glyph name={done ? 'check' : 'share'} size="44%" weight={2.2} />
    </button>
  );
}

/**
 * A tall slider that fills from the bottom. A drag moves it from where it is, so
 * it never jumps to the finger; a click, which a mouse expects to work, does.
 */
function Level({
  label,
  value,
  onChange,
  style,
  children,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  style: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; from: number; moved: boolean } | null>(null);
  /** Pulled past either end, it gives a little: -1 to 1. */
  const [give, setGive] = useState(0);

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !ref.current) return;
    if (!d.moved && Math.abs(e.clientY - d.y) < 3) return;
    d.moved = true;
    const raw = d.from + (d.y - e.clientY) / ref.current.clientHeight;
    const v = clamp(raw, 0, 1);
    setGive(rubberband(raw - v, 0.5) * 2);
    if (v !== value) onChange(v);
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !ref.current) return;
    drag.current = null;
    setGive(0);
    if (!d.moved && e.type === 'pointerup') {
      const box = ref.current.getBoundingClientRect();
      onChange(clamp((box.bottom - e.clientY) / box.height, 0, 1));
    }
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
    if (by) onChange(clamp(value + by, 0, 1));
    else if (e.key === 'Home') onChange(0);
    else if (e.key === 'End') onChange(1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={ref}
      className="cc cc-level"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-valuetext={`${Math.round(value * 100)}%`}
      data-held={give !== 0 || undefined}
      style={
        {
          ...style,
          '--at': value,
          '--sx': 1 - Math.abs(give) * 0.06,
          '--sy': 1 + Math.abs(give) * 0.08,
          '--oy': give > 0 ? '100%' : '0%',
        } as CSSProperties
      }
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, y: e.clientY, from: value, moved: false };
      }}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <span className="cc-fill" />
      {children}
    </div>
  );
}
