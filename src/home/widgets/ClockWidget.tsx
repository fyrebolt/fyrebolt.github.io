import { useEffect, useRef } from 'react';
import { useOS, useSettings } from '../../os/hooks';
import { reducedMotion } from '../../os/settings';

const TAU = Math.PI * 2;

const NUMERALS = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 1) / 12) * TAU;
  return { n: i + 1, x: 50 + Math.sin(a) * 33.5, y: 50 - Math.cos(a) * 33.5 };
});
const TICKS = Array.from({ length: 60 }, (_, i) => ({ a: i * 6, major: i % 5 === 0 }));

/** How often the slow hands are moved, in ms. It is less than a pixel's worth. */
const NUDGE = 10_000;
const MINUTE = 60_000;

/**
 * The visitor's own time. The second hand sweeps, as Apple's does, and does it by
 * itself: it is a layer being turned, so nothing is laid out or drawn again for
 * it. Moving it from here would keep the whole page awake, sixty times a second,
 * for as long as anyone looked at the Home Screen.
 */
export default function ClockWidget() {
  const hour = useRef<SVGGElement>(null);
  const minute = useRef<SVGGElement>(null);
  const second = useRef<SVGSVGElement>(null);
  const { reduceMotion } = useSettings();
  // Nobody can see it behind an app.
  const home = useOS((s) => s.view === 'home');

  useEffect(() => {
    if (!home) return;
    const sweep = second.current?.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      {
        duration: MINUTE,
        iterations: Infinity,
        // With less motion asked for it ticks.
        easing: reducedMotion() ? 'steps(60)' : 'linear',
      },
    );
    const set = () => {
      const d = new Date();
      const ms = d.getSeconds() * 1000 + d.getMilliseconds();
      const m = d.getMinutes() + ms / MINUTE;
      const h = (d.getHours() % 12) + m / 60;
      minute.current?.setAttribute('transform', `rotate(${(m * 6).toFixed(2)} 50 50)`);
      hour.current?.setAttribute('transform', `rotate(${(h * 30).toFixed(2)} 50 50)`);
      // Only when it is wrong: at the start, or on a computer that has been asleep.
      if (!sweep) return;
      const off = Math.abs((Number(sweep.currentTime) % MINUTE) - ms);
      if (Math.min(off, MINUTE - off) > 60) sweep.currentTime = ms;
    };
    set();
    const id = window.setInterval(set, NUDGE);
    document.addEventListener('visibilitychange', set);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', set);
      sweep?.cancel();
    };
  }, [home, reduceMotion]);

  return (
    <div className="w-clock" role="img" aria-label="Clock">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="49" className="w-clock-face" />
        {TICKS.map(({ a, major }) => (
          <path
            key={a}
            d={major ? 'M50 3.6v3.6' : 'M50 3.6v2.4'}
            transform={`rotate(${a} 50 50)`}
            className={major ? 'w-clock-tick major' : 'w-clock-tick'}
          />
        ))}
        {NUMERALS.map(({ n, x, y }) => (
          <text key={n} x={x} y={y} className="w-clock-numeral">
            {n}
          </text>
        ))}
        <g ref={hour}>
          <path d="M50 50V43" className="w-clock-stem" />
          <path d="M50 41V27" className="w-clock-hand" />
        </g>
        <g ref={minute}>
          <path d="M50 50V43" className="w-clock-stem" />
          <path d="M50 41V11" className="w-clock-hand" />
        </g>
        <circle cx="50" cy="50" r="3.2" className="w-clock-hub" />
      </svg>
      <svg ref={second} viewBox="0 0 100 100" aria-hidden>
        <path d="M50 59V8" className="w-clock-second" />
        <circle cx="50" cy="50" r="2.1" className="w-clock-pin" />
        <circle cx="50" cy="50" r="0.9" className="w-clock-eye" />
      </svg>
    </div>
  );
}
