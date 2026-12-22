import { useEffect, useState } from 'react';
import { useOS } from '../../os/hooks';

interface Tip {
  id: string;
  title: string;
  body: string;
}

/**
 * This looks like an iPad, and it is reasonable to assume it only looks like
 * one. These are here to say otherwise.
 */
const TIPS: readonly Tip[] = [
  {
    id: 'home',
    title: 'Go Home',
    body: 'Swipe up from the bottom edge of any app, or click the bar there.',
  },
  {
    id: 'switch',
    title: 'See Open Apps',
    body: 'Swipe up from the bottom and pause. Flick a card away to close it.',
  },
  {
    id: 'slide',
    title: 'Jump Between Apps',
    body: 'Swipe sideways along the bottom edge to get back to the last one.',
  },
];
const DWELL = 7000;

export default function TipsWidget() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const home = useOS((s) => s.view === 'home');

  useEffect(() => {
    if (!home || held) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % TIPS.length), DWELL);
    return () => window.clearTimeout(id);
  }, [i, home, held]);

  const tip = TIPS[i];
  return (
    <button
      className="w-tips"
      aria-label={`Tip: ${tip.title}. ${tip.body} Press for the next one.`}
      onClick={() => setI((n) => (n + 1) % TIPS.length)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <Demo id={tip.id} />
      <span className="w-tips-text" key={tip.id}>
        <span className="w-label">Tips</span>
        <strong>{tip.title}</strong>
        <span>{tip.body}</span>
      </span>
      <span className="w-tips-dots" aria-hidden>
        {TIPS.map((t, n) => (
          <i key={t.id} data-on={n === i || undefined} />
        ))}
      </span>
    </button>
  );
}

/** A thumbnail iPad with a finger on it, doing the thing. */
function Demo({ id }: { id: string }) {
  return (
    <span className="demo" data-demo={id} aria-hidden key={id}>
      <span className="demo-screen">
        <i className="demo-card back" />
        <i className="demo-card prev" />
        <i className="demo-card front">
          <i className="demo-bar" />
        </i>
      </span>
      <i className="demo-finger" />
    </span>
  );
}
