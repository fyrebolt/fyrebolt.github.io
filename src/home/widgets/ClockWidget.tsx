import { useEffect, useRef } from 'react';
import { useOS } from '../../os/hooks';
import { reducedMotion } from '../../os/settings';

const TAU = Math.PI * 2;

const NUMERALS = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 1) / 12) * TAU;
  return { n: i + 1, x: 50 + Math.sin(a) * 33.5, y: 50 - Math.cos(a) * 33.5 };
});
const TICKS = Array.from({ length: 60 }, (_, i) => ({ a: i * 6, major: i % 5 === 0 }));

/** The visitor's own time. The second hand sweeps, as Apple's does. */
export default function ClockWidget() {
  const hour = useRef<SVGGElement>(null);
  const minute = useRef<SVGGElement>(null);
  const second = useRef<SVGGElement>(null);
  const face = useRef<SVGSVGElement>(null);
  const home = useOS((s) => s.view === 'home');

  useEffect(() => {
    // Nobody can see it behind an app.
    if (!home) return;
    let raf = 0;
    const draw = () => {
      const d = new Date();
      const s = d.getSeconds() + (reducedMotion() ? 0 : d.getMilliseconds() / 1000);
      const m = d.getMinutes() + s / 60;
      const h = (d.getHours() % 12) + m / 60;
      second.current?.setAttribute('transform', `rotate(${(s * 6).toFixed(2)} 50 50)`);
      minute.current?.setAttribute('transform', `rotate(${(m * 6).toFixed(2)} 50 50)`);
      hour.current?.setAttribute('transform', `rotate(${(h * 30).toFixed(2)} 50 50)`);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [home]);

  return (
    <div className="w-clock">
      <svg ref={face} viewBox="0 0 100 100" role="img" aria-label="Clock">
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
        <g ref={second}>
          <path d="M50 59V8" className="w-clock-second" />
        </g>
        <circle cx="50" cy="50" r="2.1" className="w-clock-pin" />
        <circle cx="50" cy="50" r="0.9" className="w-clock-eye" />
      </svg>
    </div>
  );
}
