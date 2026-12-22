import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Button } from '../ios';
import GameScreen from '../ios/GameScreen';
import { useMuted } from '../ios/useMuted';
import { isTouchscreen } from '../os/device';
import { useAppActive } from '../os/hooks';
import { createGame, type GameEvent, type GameHandle } from './engine';
import { sfx } from './sfx';
import { HARD_WARPS, WARP_BY_ID } from './warps';
import Console from './Console';
import { NO_CHEATS, type CheatState } from './cheats';
import { LESSONS } from './tutorial';
import type { HudSnapshot } from './types';
import './game.css';

const MUTE_KEY = 'drift.muted.v1';
const CHEAT_KEY = 'drift.yolo.v1';

const EMPTY_HUD: HudSnapshot = {
  phase: 'menu',
  score: 0,
  best: 0,
  combo: 0,
  shields: 3,
  wave: 1,
  warps: [],
  locked: false,
  tutorial: null,
};

interface Banner {
  key: number;
  name: string;
  hint: string;
  color: string;
}

export default function GameApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameHandle | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [cheats, setCheats] = useState<CheatState>(() => {
    try {
      return { yolo: localStorage.getItem(CHEAT_KEY) === '1' };
    } catch {
      return NO_CHEATS;
    }
  });
  const [muted, toggleMute] = useMuted(MUTE_KEY, sfx);
  const active = useAppActive();

  // --- Engine ---------------------------------------------------------------

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let bannerTimer = 0;
    const onEvent = (e: GameEvent) => {
      if (e.kind !== 'warp' || !e.warp) return;
      const w = e.warp;
      setBanner({ key: performance.now(), name: w.name, hint: w.hint, color: w.color });
      window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => setBanner(null), 2000);
    };

    const game = createGame(canvas, {
      onHud: setHud,
      onTick: (f) => {
        const bar = barRef.current;
        if (!bar) return;
        bar.style.transform = `scaleX(${Math.max(0, Math.min(1, f))})`;
        bar.style.background = f < 0.22 ? '#ff453a' : f < 0.45 ? '#ff9f0a' : '#5ac8fa';
      },
      onEvent,
    });
    gameRef.current = game;

    return () => {
      window.clearTimeout(bannerTimer);
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  // Asleep whenever something else is in front: apps are never unmounted for
  // being in the background, so nothing else would stop it.
  useEffect(() => gameRef.current?.setActive(active), [active]);

  // Declared after the engine effect on purpose: effects run in order, so on
  // mount this fires once `gameRef` is populated and can do the arming itself.
  //
  // The flag outlives the tab, like the mute preference — a code you were told
  // once shouldn't have to be re-entered after every reload. It reaches the
  // engine as a set of benched warps, which only the next `start()` reads.
  useEffect(() => {
    try {
      localStorage.setItem(CHEAT_KEY, cheats.yolo ? '1' : '0');
    } catch {
      /* private mode — the flag just won't stick */
    }
    gameRef.current?.benchWarps(cheats.yolo ? HARD_WARPS : []);
  }, [cheats]);

  const startRun = useCallback(() => gameRef.current?.start(), []);
  const resumeRun = useCallback(() => gameRef.current?.resume(), []);
  const pauseRun = useCallback(() => gameRef.current?.pause(), []);
  const startTutorial = useCallback(() => gameRef.current?.startTutorial(), []);
  const toMenu = useCallback(() => gameRef.current?.toMenu(), []);

  // Keys mirror whatever the visible buttons do, so a run can be restarted —
  // or a lesson abandoned — without ever going back to the mouse.
  // ⌘K / Ctrl+K anywhere in Drift. Nothing in the interface points at it.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.altKey) return;
      e.preventDefault();
      setConsoleOpen((open) => {
        // Typing into a box while the arena has your mouse and a clock running
        // is nobody's idea of a good time — step out of the run first.
        if (!open && gameRef.current && hud.phase === 'playing') gameRef.current.pause();
        return !open;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, hud.phase]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const game = gameRef.current;
      if (!game) return;
      // While the prompt is up it owns the keyboard.
      if (consoleOpen) return;

      if (e.key === 'Escape') {
        // Under pointer lock the browser eats this keydown and releases the
        // lock instead, which pauses us through `onLockChange`. This branch is
        // for the cases where there is no lock to lose: the unlocked fallback,
        // and the pause card itself, where a second Esc leaves the tutorial.
        if (hud.phase === 'playing' && !hud.locked) {
          e.preventDefault();
          game.pause();
        } else if (hud.phase === 'paused' && hud.tutorial) {
          e.preventDefault();
          toMenu();
        }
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
  }, [active, hud.phase, hud.locked, hud.tutorial, consoleOpen, toMenu, resumeRun, startRun]);

  const overlayClick = hud.phase === 'paused' ? resumeRun : startRun;

  // The tutorial owns the whole arena chrome: no score, no clock and no warp
  // chips, because the lesson card already names the one warp in force. That
  // holds through the closing card too, where the bar reads a full eleven of
  // eleven instead of flashing a meaningless clock back at you.
  const tut = hud.tutorial;
  const teaching = tut !== null && tut.step < tut.total;

  const playing = hud.phase === 'playing';
  return (
    <GameScreen
      muted={muted}
      onMute={toggleMute}
      // There is no clicking anything while the game holds the pointer.
      onPause={playing && !hud.locked ? pauseRun : undefined}
      left={
        !tut &&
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
            {tut ? (
              // Same bar, different quantity: lessons banked instead of seconds.
              <div
                key="lessons"
                style={{ transform: `scaleX(${tut.step / tut.total})`, background: '#bf5af2' }}
              />
            ) : (
              <div key="clock" ref={barRef} />
            )}
          </div>
        )
      }
      right={
        <>
          {playing && hud.locked && <kbd>esc</kbd>}
          {!tut && hud.phase !== 'menu' && hud.combo > 1 && (
            <span key={hud.combo} className="game-combo">
              ×{hud.combo}
            </span>
          )}
          {!tut && hud.phase !== 'menu' && (
            <span className="game-shields" role="img" aria-label={`${hud.shields} hits left`}>
              {[0, 1, 2].map((i) => (
                <i key={i} data-on={i < hud.shields || undefined} />
              ))}
            </span>
          )}
        </>
      }
    >
      <canvas ref={canvasRef} className="game-canvas" aria-label="Drift arena" />

      {!tut && (
        <div className="gs-chips" aria-live="polite">
          {hud.warps.map((w) => {
            const def = WARP_BY_ID[w.id];
            return (
              <span
                key={w.id}
                className="gs-chip"
                style={{ '--chip': def.color } as CSSProperties}
                title={def.hint}
              >
                <b style={{ transform: `scaleX(${w.remaining / w.total})` }} />
                <span>{def.name}</span>
              </span>
            );
          })}
        </div>
      )}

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

      {teaching && <LessonCard step={tut.step} total={tut.total} />}

      {!playing && (
        <div
          className="gs-scrim"
          // Only the backdrop restarts; clicks inside the card belong to the
          // card's own button.
          onClick={(e) => {
            if (e.target === e.currentTarget) overlayClick();
          }}
        >
          {hud.phase === 'menu' && (
            <Menu onStart={startRun} onLearn={startTutorial} best={hud.best} />
          )}
          {hud.phase === 'paused' && (
            <Paused
              onResume={resumeRun}
              onRestart={startRun}
              onMenu={toMenu}
              tutorial={hud.tutorial !== null}
            />
          )}
          {hud.phase === 'over' &&
            (hud.tutorial ? (
              <TutorialDone onPlay={startRun} onRepeat={startTutorial} />
            ) : (
              <Over hud={hud} onAgain={startRun} onLearn={startTutorial} />
            ))}
        </div>
      )}
      {consoleOpen && (
        <Console state={cheats} onState={setCheats} onClose={() => setConsoleOpen(false)} />
      )}
    </GameScreen>
  );
}

// --- The lesson card --------------------------------------------------------

/**
 * The persistent caption for the warp currently being taught. It sits inside
 * the arena because under pointer lock the arena is the whole world — a caption
 * anywhere else is a caption nobody reads.
 */
function LessonCard({ step, total }: { step: number; total: number }) {
  const lesson = LESSONS[step];
  if (!lesson) return null;
  // Warp lessons borrow their name, one-liner and colour from the catalogue, so
  // the card and the HUD chip can never describe the same warp differently.
  const { name, hint, color } = lesson.warp
    ? WARP_BY_ID[lesson.warp]
    : { name: lesson.title, hint: lesson.hint, color: lesson.color };
  return (
    <div
      key={step}
      className="game-lesson"
      style={{ '--lesson': color } as CSSProperties}
      role="status"
      aria-live="polite"
    >
      <div className="game-lesson-bar">
        <strong>{name}</strong>
        <span>
          {step + 1} of {total}
        </span>
      </div>
      <em>{hint}</em>
      <p>{lesson.body}</p>
      <div className="game-lesson-bar">
        <b>Collect the orb to continue</b>
        {!isTouchscreen() && (
          <span>
            <kbd>esc</kbd> to leave
          </span>
        )}
      </div>
    </div>
  );
}

// --- Overlays ---------------------------------------------------------------

function Menu({
  onStart,
  onLearn,
  best,
}: {
  onStart: () => void;
  onLearn: () => void;
  best: number;
}) {
  return (
    <div className="gs-title game-title">
      <h1>Drift</h1>
      <p>Your cursor stops being yours.</p>
      <ul className="gs-rules">
        <li>
          <OrbArt />
          <b>Collect</b>
          Cyan orbs buy you time and build a combo.
        </li>
        <li>
          <HunterArt />
          <b>Dodge</b>
          Red hunters. Three hits and the run is over.
        </li>
        <li>
          <WarpArt />
          <b>Adapt</b>
          Warps rewrite how your hand moves the cursor. The grid shows you the lie.
        </li>
      </ul>
      <div className="gs-actions">
        <Button variant="primary" onClick={onStart}>
          Take the Cursor
        </Button>
        <Button onClick={onLearn}>Learn the Warps</Button>
      </div>
      <p className="gs-hint">
        {best > 0 && <>Best {best.toLocaleString()} · </>}
        {isTouchscreen() ? (
          'Drag anywhere to move'
        ) : (
          <>
            <kbd>esc</kbd> gives it back
          </>
        )}
      </p>
    </div>
  );
}

/* The three things on the floor, drawn as render.ts draws them. */
function OrbArt() {
  return (
    <svg viewBox="-30 -30 60 60" aria-hidden>
      <circle r="24" fill="#7ff0ff" opacity="0.1" />
      <circle r="17" fill="#7ff0ff" opacity="0.14" />
      <circle r="12.5" fill="none" stroke="#7ff0ff" strokeWidth="1.8" opacity="0.75" />
      <circle r="6" fill="#e2fdff" />
    </svg>
  );
}
function HunterArt() {
  const points = Array.from({ length: 6 }, (_, i) => {
    const r = i % 2 ? 6.6 : 18;
    const a = ((i * 60 - 78) * Math.PI) / 180;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  });
  return (
    <svg viewBox="-30 -30 60 60" aria-hidden>
      <circle r="24" fill="#ff375f" opacity="0.12" />
      <polygon points={points.join(' ')} fill="#18060e" stroke="#ff455a" strokeWidth="2" />
      <circle r="3.2" fill="#ff788c" />
    </svg>
  );
}
function WarpArt() {
  const lines = [-14, 0, 14];
  return (
    <svg viewBox="-30 -30 60 60" aria-hidden>
      <g transform="rotate(24)" stroke="#bf5af2" strokeWidth="1.6" strokeLinecap="round">
        {lines.map((v) => (
          <path key={v} d={`M${v} -21V21M-21 ${v}H21`} opacity={v ? 0.45 : 1} />
        ))}
      </g>
      <circle r="4.6" fill="#fff" />
    </svg>
  );
}

/**
 * This card is where every "I want out of this" lands: restart the run, or
 * drop back to the title — which is the one route from a run to the tutorial
 * that isn't dying first.
 */
function Paused({
  onResume,
  onRestart,
  onMenu,
  tutorial,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  tutorial: boolean;
}) {
  return (
    <div className="gs-panel">
      <h2>Paused</h2>
      <p>{isTouchscreen() ? 'Take your time.' : 'You have your cursor back.'}</p>
      <div className="gs-actions">
        <Button variant="primary" onClick={onResume}>
          Resume
        </Button>
        {tutorial ? (
          <Button onClick={onMenu}>Leave Tutorial</Button>
        ) : (
          <>
            <Button onClick={onRestart}>Restart</Button>
            <Button onClick={onMenu}>Quit to Menu</Button>
          </>
        )}
      </div>
    </div>
  );
}

function TutorialDone({ onPlay, onRepeat }: { onPlay: () => void; onRepeat: () => void }) {
  return (
    <div className="gs-panel">
      <h2>That’s Every Warp</h2>
      <p>In a real run they arrive on a clock, up to three at once, and the hunters don’t miss.</p>
      <div className="gs-actions">
        <Button variant="primary" onClick={onPlay}>
          Take the Cursor
        </Button>
        <Button onClick={onRepeat}>Run It Again</Button>
      </div>
    </div>
  );
}

function Over({
  hud,
  onAgain,
  onLearn,
}: {
  hud: HudSnapshot;
  onAgain: () => void;
  onLearn: () => void;
}) {
  const record = hud.score > 0 && hud.score >= hud.best;
  return (
    <div className="gs-panel">
      <h2>{record ? 'New Best' : 'Run Over'}</h2>
      <p className="gs-big">{hud.score.toLocaleString()}</p>
      <p>
        Wave {hud.wave} · Best {hud.best.toLocaleString()}
      </p>
      <div className="gs-actions">
        <Button variant="primary" onClick={onAgain}>
          Play Again
        </Button>
        <Button onClick={onLearn}>Learn the Warps</Button>
      </div>
    </div>
  );
}
