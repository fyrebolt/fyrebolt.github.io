import type { ReactNode } from 'react';
import Glyph from './Glyph';
import './game-screen.css';

/**
 * A game, edge to edge under the status bar.
 *
 * The strip along the top — what you have, what is running out, and the two
 * buttons every game needs — is the same in all of them. Everything below it
 * belongs to the game.
 */
export default function GameScreen({
  left,
  middle,
  right,
  muted,
  onMute,
  onPause,
  children,
}: {
  left?: ReactNode;
  middle?: ReactNode;
  right?: ReactNode;
  muted: boolean;
  onMute: () => void;
  /** Leave out when there is nothing going on to pause. */
  onPause?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="gs">
      {children}
      <header className="gs-top">
        <div className="gs-left">{left}</div>
        <div className="gs-middle">{middle}</div>
        <div className="gs-right">
          {right}
          {onPause && (
            <button className="gs-btn" onClick={onPause} aria-label="Pause">
              <Glyph name="pause" size={19} weight={1.5} filled />
            </button>
          )}
          <button
            className="gs-btn"
            onClick={onMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            <Glyph name={muted ? 'volume-x' : 'volume-2'} size={19} />
          </button>
        </div>
      </header>
    </div>
  );
}
