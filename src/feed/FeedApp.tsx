import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Button } from '../ios';
import GameScreen from '../ios/GameScreen';
import { useMuted } from '../ios/useMuted';
import { isTouchscreen } from '../os/device';
import { useAppActive } from '../os/hooks';
import { createFeed, type FeedEvent, type FeedHandle } from './engine';
import { sfx } from './sfx';
import { QUIRK_BY_ID } from './quirks';
import type { HudSnapshot } from './types';
import './feed.css';

const MUTE_KEY = 'doomscroll.muted.v1';

const EMPTY_HUD: HudSnapshot = {
  phase: 'menu',
  score: 0,
  best: 0,
  combo: 0,
  shields: 3,
  wave: 1,
  quirks: [],
  pinned: null,
};

interface Banner {
  key: number;
  name: string;
  hint: string;
  color: string;
}

export default function FeedApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<FeedHandle | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [muted, toggleMute] = useMuted(MUTE_KEY, sfx);
  const active = useAppActive();

  // --- Engine ---------------------------------------------------------------

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let bannerTimer = 0;
    const onEvent = (e: FeedEvent) => {
      if (e.kind !== 'quirk' || !e.quirk) return;
      const q = e.quirk;
      setBanner({ key: performance.now(), name: q.name, hint: q.hint, color: q.color });
      window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => setBanner(null), 2000);
    };

    const feed = createFeed(canvas, {
      onHud: setHud,
      onTick: (f) => {
        const bar = barRef.current;
        if (!bar) return;
        bar.style.transform = `scaleX(${Math.max(0, Math.min(1, f))})`;
        bar.style.background = f < 0.22 ? '#ff453a' : f < 0.45 ? '#ff9f0a' : '#5ac8fa';
      },
      onEvent,
    });
    feedRef.current = feed;

    return () => {
      window.clearTimeout(bannerTimer);
      feed.destroy();
      feedRef.current = null;
    };
  }, []);

  // Asleep whenever something else is in front: apps are never unmounted for
  // being in the background, so nothing else would stop it.
  useEffect(() => feedRef.current?.setActive(active), [active]);

  const startRun = useCallback(() => feedRef.current?.start(), []);
  const resumeRun = useCallback(() => feedRef.current?.resume(), []);
  const pauseRun = useCallback(() => feedRef.current?.pause(), []);
  const toMenu = useCallback(() => feedRef.current?.toMenu(), []);

  // There is no pointer lock to lose here, so Esc is a plain toggle: it is the
  // one gesture that has to work whether or not the mouse is over the feed.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (!feedRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (hud.phase === 'playing') pauseRun();
        else if (hud.phase === 'paused') resumeRun();
        return;
      }
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (hud.phase === 'playing') return;
      e.preventDefault();
      if (hud.phase === 'paused') resumeRun();
      else startRun();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, hud.phase, pauseRun, resumeRun, startRun]);

  const overlayClick = hud.phase === 'paused' ? resumeRun : startRun;

  const playing = hud.phase === 'playing';
  return (
    <GameScreen
      muted={muted}
      onMute={toggleMute}
      onPause={playing ? pauseRun : undefined}
      left={
        hud.phase !== 'menu' && (
          <>
            <span className="gs-score">{hud.score.toLocaleString()}</span>
            <span className="gs-sub">
              Wave {hud.wave} · Best {hud.best.toLocaleString()}
            </span>
          </>
        )
      }
      middle={
        hud.phase !== 'menu' && (
          <div className="gs-meter" aria-hidden>
            <div ref={barRef} />
          </div>
        )
      }
      right={
        hud.phase !== 'menu' && (
          <>
            {hud.combo > 1 && (
              <span key={hud.combo} className="feed-combo">
                ×{hud.combo}
              </span>
            )}
            <span className="feed-shields" role="img" aria-label={`${hud.shields} hooks left`}>
              {[0, 1, 2].map((i) => (
                <i key={i} data-on={i < hud.shields || undefined} />
              ))}
            </span>
          </>
        )
      }
    >
      <canvas ref={canvasRef} className="feed-canvas" aria-label="Doomscroll feed" />
      {hud.phase !== 'menu' && <div className="feed-fade" />}

      <div className="gs-chips" aria-live="polite">
        {hud.quirks.map((q) => {
          const def = QUIRK_BY_ID[q.id];
          return (
            <span
              key={q.id}
              className="gs-chip"
              style={{ '--chip': def.color } as CSSProperties}
              title={def.hint}
            >
              <b style={{ transform: `scaleX(${q.remaining / q.total})` }} />
              <span>{def.name}</span>
            </span>
          );
        })}
      </div>

      {banner && (
        <div
          key={banner.key}
          className="gs-banner"
          style={{ '--chip': banner.color } as CSSProperties}
          role="status"
        >
          <strong>{banner.name}</strong>
          <span>{banner.hint}</span>
        </div>
      )}

      {!playing && (
        <div
          className="gs-scrim"
          data-menu={hud.phase === 'menu' || undefined}
          // Only the backdrop restarts; clicks inside the card belong to the
          // card's own button.
          onClick={(e) => {
            if (e.target === e.currentTarget) overlayClick();
          }}
        >
          {hud.phase === 'menu' && <Menu onStart={startRun} best={hud.best} />}
          {hud.phase === 'paused' && (
            <Paused onResume={resumeRun} onRestart={startRun} onMenu={toMenu} />
          )}
          {hud.phase === 'over' && <Over hud={hud} onAgain={startRun} onMenu={toMenu} />}
        </div>
      )}
    </GameScreen>
  );
}

// --- Overlays ---------------------------------------------------------------

function Menu({ onStart, best }: { onStart: () => void; best: number }) {
  return (
    <div className="gs-title feed-title">
      <h1>Doomscroll</h1>
      <p>The feed reads you back.</p>
      <ul className="gs-rules">
        <li>
          <CardArt color="#7ff0ff" read={0.7} />
          <b>Stop</b>
          Slow down to read a post. Reading scores, and buys back attention.
        </li>
        <li>
          <CardArt color="#ff453a" read={0} />
          <b>Fly Past</b>
          Bait drains you while you look. Linger and it hooks you; three hooks ends the run.
        </li>
        <li>
          <CardArt color="#bf5af2" read={1} />
          <b>Outrun</b>
          Ads take the feed for a second, unless you were already moving.
        </li>
        <li>
          <RailArt />
          <b>Adapt</b>
          The algorithm keeps rewriting your scroll. The rail on the right shows how.
        </li>
      </ul>
      <div className="gs-actions">
        <Button variant="primary" onClick={onStart}>
          Start Scrolling
        </Button>
      </div>
      <p className="gs-hint">
        {best > 0 && <>Best {best.toLocaleString()} · </>}
        {isTouchscreen() ? (
          'Drag to scroll'
        ) : (
          <>
            Wheel, drag, or <kbd>↑</kbd> <kbd>↓</kbd>
          </>
        )}
      </p>
    </div>
  );
}

/** A post in the feed, a fraction of the way read. */
function CardArt({ color, read }: { color: string; read: number }) {
  return (
    <svg viewBox="-30 -30 60 60" fill="none" aria-hidden>
      <rect x="-21" y="-23" width="42" height="46" rx="9" fill={color} fillOpacity="0.13" />
      <rect x="-21" y="-23" width="42" height="46" rx="9" stroke={color} strokeWidth="1.8" />
      <circle cx="-12" cy="-13" r="4" fill={color} />
      <path d="M-4 -13H12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <path
        d="M-14 -1H14M-14 6H7"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.34"
      />
      <path d="M-14 15H14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.16" />
      {read > 0 && (
        <path d={`M-14 15h${28 * read}`} stroke={color} strokeWidth="2.6" strokeLinecap="round" />
      )}
    </svg>
  );
}
function RailArt() {
  return (
    <svg viewBox="-30 -30 60 60" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M0 -22V22" stroke="#ffd60a" strokeWidth="2" opacity="0.35" />
      <path d="M-9 -3L0 -13L9 -3M-9 14L0 4L9 14" stroke="#ffd60a" strokeWidth="3" />
    </svg>
  );
}

function Paused({
  onResume,
  onRestart,
  onMenu,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="gs-panel">
      <h2>Paused</h2>
      <p>The feed will wait. It always waits.</p>
      <div className="gs-actions">
        <Button variant="primary" onClick={onResume}>
          Resume
        </Button>
        <Button onClick={onRestart}>Restart</Button>
        <Button onClick={onMenu}>Quit to Menu</Button>
      </div>
    </div>
  );
}

function Over({
  hud,
  onAgain,
  onMenu,
}: {
  hud: HudSnapshot;
  onAgain: () => void;
  onMenu: () => void;
}) {
  const record = hud.score > 0 && hud.score >= hud.best;
  return (
    <div className="gs-panel">
      <h2>{record ? 'New Best' : hud.shields > 0 ? 'Out of Attention' : 'Hooked'}</h2>
      <p className="gs-big">{hud.score.toLocaleString()}</p>
      <p>
        Wave {hud.wave} · Best {hud.best.toLocaleString()}
      </p>
      <div className="gs-actions">
        <Button variant="primary" onClick={onAgain}>
          Scroll Again
        </Button>
        <Button onClick={onMenu}>Menu</Button>
      </div>
    </div>
  );
}
