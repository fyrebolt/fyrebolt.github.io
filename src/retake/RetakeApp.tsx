import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Button } from '../ios';
import GameScreen from '../ios/GameScreen';
import Glyph from '../ios/Glyph';
import { useMuted } from '../ios/useMuted';
import { isTouchscreen } from '../os/device';
import { useAppActive } from '../os/hooks';
import { createEngine, type Control, type Hud } from './engine';
import { LEVELS } from './levels';
import { sfx } from './sfx';
import './retake.css';

const MUTE_KEY = 'retake.muted.v1';

const EMPTY_HUD: Hud = {
  levelIndex: 0,
  levelCount: LEVELS.length,
  levelName: LEVELS[0].name,
  hint: LEVELS[0].hint,
  take: 1,
  takes: LEVELS[0].takes,
  ghosts: 0,
  secondsLeft: LEVELS[0].seconds,
  phase: 'slate',
  ending: null,
};

const ENDING_COPY: Record<string, { title: string; line: string }> = {
  cut: { title: 'Cut', line: 'In the can. It plays back with the next one.' },
  died: { title: 'Cut!', line: 'Didn’t survive the stunt. It still counts.' },
  expired: { title: 'That’s Time', line: 'The take ran long. It still counts.' },
};

export default function RetakeApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ReturnType<typeof createEngine> | null>(null);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [muted, toggleMute] = useMuted(MUTE_KEY, sfx);
  const active = useAppActive();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createEngine(canvas, {
      onHud: setHud,
      // The buttons on screen go down with the keys they stand for.
      onControl: (k, down) =>
        padRef.current?.querySelector(`[data-key="${k}"]`)?.toggleAttribute('data-down', down),
    });
    engineRef.current = engine;
    // A dev-only handle on the loop. The game is driven by requestAnimationFrame,
    // which never fires in a hidden document, so an automated browser cannot
    // play it — but it can step the world through this and screenshot the
    // result. Vite drops the whole branch from a production build.
    if (import.meta.env.DEV) {
      (window as unknown as { __retake?: unknown }).__retake = engine;
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Only while it is in front: the engine listens to the whole window's keys.
  useEffect(() => {
    if (active) engineRef.current?.start();
    else engineRef.current?.stop();
  }, [active]);

  const { phase } = hud;
  const rolling = phase === 'rolling';
  const ending = hud.ending ? ENDING_COPY[hud.ending] : null;
  const takesLeft = Math.max(0, hud.takes - hud.ghosts);
  const advance = () => engineRef.current?.advance();
  const reshoot = () => engineRef.current?.reshoot();

  return (
    <GameScreen
      muted={muted}
      onMute={toggleMute}
      onPause={rolling ? () => engineRef.current?.pause() : undefined}
      left={
        <>
          <span className="rt-name">{hud.levelName}</span>
          <span className="gs-sub">
            Shot {hud.levelIndex + 1} of {hud.levelCount}
          </span>
        </>
      }
      middle={
        // The film strip: one frame per take, spent and remaining.
        <div className="rt-strip" role="img" aria-label={`${takesLeft} of ${hud.takes} takes left`}>
          {Array.from({ length: hud.takes }, (_, i) => (
            <span
              key={i}
              data-state={i < hud.ghosts ? 'spent' : i === hud.ghosts && rolling ? 'rolling' : undefined}
            />
          ))}
        </div>
      }
      right={
        rolling && (
          <span className="rt-rec">
            <i />
            {hud.secondsLeft}s
          </span>
        )
      }
    >
      <canvas ref={canvasRef} className="rt-canvas" aria-label={`${hud.levelName} — the stage`} />

      <div className="rt-pad" ref={padRef} data-off={!rolling || undefined}>
        <div>
          <PadKey k="left" label="Left" engine={engineRef}>
            <Glyph name="arrow-left" size={22} weight={2.4} />
          </PadKey>
          <PadKey k="right" label="Right" engine={engineRef}>
            <Glyph name="arrow-right" size={22} weight={2.4} />
          </PadKey>
        </div>
        <div>
          <Button onClick={() => engineRef.current?.cut()} disabled={!rolling}>
            Cut {!isTouchscreen() && <kbd>R</kbd>}
          </Button>
          <Button onClick={reshoot}>
            Reshoot {!isTouchscreen() && <kbd>esc</kbd>}
          </Button>
        </div>
        <div>
          <PadKey k="jump" label="Jump" engine={engineRef} wide>
            Jump
          </PadKey>
        </div>
      </div>

      {phase === 'cut' && ending && (
        <div className="rt-cut" role="status">
          <strong>{ending.title}</strong>
          <span>{ending.line}</span>
        </div>
      )}

      {/* Everything that waits for the player. Tapping anywhere gets on with it,
          as Space does. */}
      {!rolling && phase !== 'cut' && (
        <div
          className="gs-scrim"
          data-slate={phase === 'slate' || undefined}
          onClick={(e) => {
            if (e.target === e.currentTarget) advance();
          }}
        >
          {phase === 'slate' && <Slate hud={hud} onRoll={advance} />}

          {phase === 'paused' && (
            <div className="gs-panel">
              <h2>Paused</h2>
              <p>
                {hud.levelName}, take {hud.take}
              </p>
              <div className="gs-actions">
                <Button variant="primary" onClick={advance}>
                  Resume
                </Button>
                <Button onClick={reshoot}>Reshoot the Scene</Button>
              </div>
            </div>
          )}

          {phase === 'wrap' && (
            <div className="gs-panel rt-wrap">
              <h2>That’s a Wrap</h2>
              <p>
                {hud.levelName}, in {hud.ghosts + 1} take{hud.ghosts ? 's' : ''}.
              </p>
              <div className="gs-actions">
                <Button variant="primary" onClick={advance}>
                  {hud.levelIndex + 1 < hud.levelCount ? 'Next Shot' : 'Back to the First Shot'}
                </Button>
                <Button onClick={reshoot}>Shoot It Again</Button>
              </div>
            </div>
          )}

          {phase === 'out-of-takes' && (
            <div className="gs-panel rt-out">
              <h2>Out of Takes</h2>
              <p>The stand-ins are in the wrong places. Shoot the scene again.</p>
              <div className="gs-actions">
                <Button variant="primary" onClick={reshoot}>
                  Reshoot the Scene
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </GameScreen>
  );
}

/** A key on the screen. It is held for as long as a finger is on it. */
function PadKey({
  k,
  label,
  wide = false,
  engine,
  children,
}: {
  k: Control;
  label: string;
  wide?: boolean;
  engine: { current: ReturnType<typeof createEngine> | null };
  children: ReactNode;
}) {
  const hold = (down: boolean) => (e: PointerEvent<HTMLButtonElement>) => {
    if (down) {
      // Keep focus where it was, and keep hold of the finger if it slides off.
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    engine.current?.press(k, down);
  };
  return (
    <button
      className="rt-key"
      data-key={k}
      data-wide={wide || undefined}
      aria-label={label}
      tabIndex={-1}
      onPointerDown={hold(true)}
      onPointerUp={hold(false)}
      onPointerCancel={hold(false)}
      onLostPointerCapture={hold(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

function Slate({ hud, onRoll }: { hud: Hud; onRoll: () => void }) {
  return (
    <div className="rt-slate" key={hud.levelIndex}>
      <div className="rt-clap" aria-hidden />
      <div className="rt-clap" data-lower aria-hidden />
      <dl>
        <div>
          <dt>Shot</dt>
          <dd>{hud.levelIndex + 1}</dd>
        </div>
        <div>
          <dt>Take</dt>
          <dd>{hud.take}</dd>
        </div>
        <div>
          <dt>Takes Left</dt>
          <dd>{hud.takes - hud.ghosts}</dd>
        </div>
      </dl>
      <h2>{hud.levelName}</h2>
      <p>{hint(hud)}</p>
      <Button variant="primary" onClick={onRoll}>
        Roll It {!isTouchscreen() && <kbd>space</kbd>}
      </Button>
    </div>
  );
}

/** The levels explain themselves in keys, which is no help without any. */
function hint(hud: Hud): string {
  if (!isTouchscreen()) return hud.hint;
  return hud.hint
    .replace('Arrows or A/D to move, Space to jump.', 'Move with the arrows, and jump.')
    .replace('Press R to cut', 'Tap Cut');
}
