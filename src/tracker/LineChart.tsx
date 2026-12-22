import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { nearest, timeTicks, valueTicks } from './ticks';

export interface Point {
  /** When, in ms. */
  t: number;
  v: number;
}

/** Room for the numbers down the right, the dates along the bottom, and the line itself. */
const RIGHT = 46;
const BOTTOM = 26;
const TOP = 10;
const LEFT = 6;
/** Moving less than this between press and release is a click, not a sweep. */
const SLOP = 6;

/**
 * One number over time. Hovering — or the arrow keys — walks a hairline from
 * reading to reading and reports where it is; what to say about it is up to the
 * page. Sweeping across zooms, if the page wants to know about that.
 */
export default function LineChart({
  points,
  label,
  describe,
  at,
  onAt,
  marked = -1,
  onPick,
  onZoom,
}: {
  /** Oldest first, at least two. */
  points: readonly Point[];
  /** What this is a chart of, for anyone who can't see it. */
  label: string;
  /** One reading, in words. */
  describe: (p: Point) => string;
  /** Which reading the hairline is on. Null for none. */
  at: number | null;
  onAt: (i: number | null) => void;
  /** A reading to leave a mark on. */
  marked?: number;
  onPick?: (i: number) => void;
  onZoom?: (from: number, to: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [sweep, setSweep] = useState<{ from: number; to: number } | null>(null);
  const wash = useId();

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const times = useMemo(() => points.map((p) => p.t), [points]);
  const plot = useMemo(() => {
    if (!size || size.w < 80 || points.length < 2) return null;
    const { w, h } = size;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    let min = Infinity;
    let max = -Infinity;
    for (const p of points) {
      if (p.v < min) min = p.v;
      if (p.v > max) max = p.v;
    }
    const rules = valueTicks(min, max, h > 200 ? 4 : 3);
    const lo = rules[0];
    const hi = rules[rules.length - 1];
    const x = (t: number) => LEFT + ((t - t0) / Math.max(1, t1 - t0)) * (w - LEFT - RIGHT);
    const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (h - TOP - BOTTOM);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
    const floor = (h - BOTTOM).toFixed(1);
    return {
      x,
      y,
      rules,
      line,
      area: `${line}V${floor}H${x(t0).toFixed(1)}Z`,
      dates: timeTicks(t0, t1, Math.max(2, Math.floor((w - RIGHT) / 92))),
      timeAt: (px: number) => t0 + ((px - LEFT) / (w - LEFT - RIGHT)) * (t1 - t0),
    };
  }, [points, size]);

  /** Where a pointer is across the chart, whatever the iPad has been scaled by. */
  const across = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * (size?.w ?? r.width);
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const px = across(e);
    setSweep({ from: px, to: px });
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!plot) return;
    const px = across(e);
    onAt(nearest(times, plot.timeAt(px)));
    if (sweep) setSweep({ ...sweep, to: px });
  };
  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (!plot || !sweep) return;
    const px = across(e);
    setSweep(null);
    if (Math.abs(px - sweep.from) > SLOP) {
      const ends = [plot.timeAt(sweep.from), plot.timeAt(px)].sort((a, b) => a - b);
      onZoom?.(ends[0], ends[1]);
    } else {
      onPick?.(nearest(times, plot.timeAt(px)));
    }
    if (e.pointerType !== 'mouse') onAt(null);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const last = points.length - 1;
    const from = at ?? last;
    const step = e.shiftKey ? 10 : 1;
    const to = { ArrowLeft: from - step, ArrowRight: from + step, Home: 0, End: last }[e.key];
    if (to !== undefined) onAt(Math.max(0, Math.min(last, to)));
    else if ((e.key === 'Enter' || e.key === ' ') && at !== null) onPick?.(at);
    else return;
    e.preventDefault();
  };

  const shown = points[at ?? -1];
  const mark = points[marked];
  const last = points[points.length - 1];
  const swept = sweep && Math.abs(sweep.to - sweep.from) > SLOP ? sweep : null;

  return (
    <div ref={box} className="tk-plot">
      {plot && size && (
        <svg
          width={size.w}
          height={size.h}
          tabIndex={0}
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={at ?? points.length - 1}
          aria-valuetext={describe(shown ?? last)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setSweep(null)}
          onPointerLeave={() => {
            if (!sweep) onAt(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => onAt(null)}
        >
          <defs>
            <linearGradient id={wash} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--tk-line)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--tk-line)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {plot.rules.map((v) => (
            <g key={v}>
              <line className="tk-rule" x1={0} x2={size.w - RIGHT} y1={plot.y(v)} y2={plot.y(v)} />
              <text className="tk-tick" x={size.w - RIGHT + 9} y={plot.y(v)} dy="0.35em">
                {v.toLocaleString()}
              </text>
            </g>
          ))}
          {plot.dates.map(({ t, label: text }) => {
            const px = plot.x(t);
            // Hung from the tick, so the first and last stay on the chart.
            return px > size.w - RIGHT - 18 ? null : (
              <text key={t} className="tk-tick" x={Math.max(px, LEFT)} y={size.h - 6}>
                {text}
              </text>
            );
          })}

          <path d={plot.area} fill={`url(#${wash})`} />
          <path className="tk-line" d={plot.line} />

          {swept && (
            <rect
              className="tk-sweep"
              x={Math.min(swept.from, swept.to)}
              y={TOP}
              width={Math.abs(swept.to - swept.from)}
              height={size.h - TOP - BOTTOM}
            />
          )}
          {mark && <Marker x={plot.x(mark.t)} y={plot.y(mark.v)} h={size.h} still />}
          {shown ? (
            <Marker x={plot.x(shown.t)} y={plot.y(shown.v)} h={size.h} />
          ) : (
            !mark && <circle className="tk-dot" cx={plot.x(last.t)} cy={plot.y(last.v)} r={4.5} />
          )}
        </svg>
      )}
    </div>
  );
}

function Marker({ x, y, h, still }: { x: number; y: number; h: number; still?: boolean }) {
  return (
    <g>
      <line
        className="tk-hair"
        data-still={still || undefined}
        x1={x}
        x2={x}
        y1={TOP}
        y2={h - BOTTOM}
      />
      <circle className="tk-dot" cx={x} cy={y} r={5} />
    </g>
  );
}
