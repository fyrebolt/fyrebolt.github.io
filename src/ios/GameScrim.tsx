import { useState, type ReactNode } from 'react';

/**
 * What covers a game while it waits for the player: its title, or that it is paused.
 * Pressing it anywhere does what the main button on it does.
 */
export default function GameScrim({
  className = '',
  onPress,
  children,
}: {
  className?: string;
  onPress: () => void;
  /** Null when there is nothing to wait for. */
  children: ReactNode;
}) {
  const open = children !== null;
  // On its way out it still says what it said, and the game under it can already be played.
  const [last, setLast] = useState({ className, children });
  const [leaving, setLeaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const [turn, setTurn] = useState(0);
  if (open && children !== last.children) setLast({ className, children });
  if (open !== wasOpen) {
    setWasOpen(open);
    setLeaving(!open);
    // If it is wanted again before it has gone, that is a new one.
    if (open) setTurn(turn + 1);
  }

  if (!open && !leaving) return null;
  const shown = open ? { className, children } : last;
  return (
    <div
      key={turn}
      className={`gs-scrim ${shown.className}`}
      data-leaving={leaving || undefined}
      inert={!open}
      // Only around the card. What is pressed on it is the card's own business.
      onClick={(e) => {
        if (e.target === e.currentTarget) onPress();
      }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && leaving) setLeaving(false);
      }}
    >
      {shown.children}
    </div>
  );
}
