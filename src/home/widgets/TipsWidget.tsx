import { useEffect, useState } from 'react';
import { useOS } from '../../os/hooks';
import GestureDemo from '../GestureDemo';
import { GESTURES } from '../gestures';

const DWELL = 7000;

/** One thing at a time that this iPad can do. Settings has the whole list. */
export default function TipsWidget() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const home = useOS((s) => s.view === 'home' && !s.panel);

  useEffect(() => {
    if (!home || held) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % GESTURES.length), DWELL);
    return () => window.clearTimeout(id);
  }, [i, home, held]);

  const tip = GESTURES[i];
  return (
    <button
      className="w-tips"
      aria-label={`Tip: ${tip.title}. ${tip.body} Press for the next one.`}
      onClick={() => setI((n) => (n + 1) % GESTURES.length)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <GestureDemo id={tip.id} />
      <span className="w-tips-text" key={tip.id}>
        <span className="w-label">Tips</span>
        <strong>{tip.title}</strong>
        <span>{tip.body}</span>
      </span>
      <span className="w-tips-dots" aria-hidden>
        {GESTURES.map((t, n) => (
          <i key={t.id} data-on={n === i || undefined} />
        ))}
      </span>
    </button>
  );
}
