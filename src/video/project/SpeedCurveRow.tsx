// ===== The Time Machine's speed curve, on the timeline =====
//
// Drawn where it is used: click the lane to add a point, drag one up or down for
// speed and sideways for time. Straight lines between points, flat beyond them, and
// no points at all is normal speed. It is the same array the inspector edits.

import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { SpeedPoint } from '../timemachine/types';
import { MAX_SPEED, sortedSpeeds } from '../timemachine/types';
import type { BeginDrag } from './ClipLane';

const H = 64; // lane height, px
const PAD_Y = 11; // so points at either extreme can still be grabbed
const POINT_R = 6;

interface Props {
  points: SpeedPoint[];
  duration: number;
  /** Pixels to a second. */
  pps: number;
  selected: boolean;
  selectedIdx: number | null;
  /** Layer state: `locked` refuses every point edit (the lane still selects the
   *  layer, so its panel stays reachable); `hidden` only dims the lane. */
  locked?: boolean;
  hidden?: boolean;
  begin: BeginDrag;
  onSelectLayer: () => void;
  onAddPoint: (t: number, speed: number) => void;
  onMovePoint: (idx: number, t: number, speed: number) => void;
  onRemovePoint: (idx: number) => void;
  onSelectPoint: (idx: number) => void;
}

const inner = H - 2 * PAD_Y;
const y = (speed: number) => PAD_Y + (1 - speed / MAX_SPEED) * inner;

export default function SpeedCurveRow({
  points,
  duration,
  pps,
  selected,
  selectedIdx,
  locked = false,
  hidden = false,
  begin,
  onSelectLayer,
  onAddPoint,
  onMovePoint,
  onRemovePoint,
  onSelectPoint,
}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const width = Math.max(1, duration * pps);

  const read = (e: ReactPointerEvent): { t: number; speed: number } => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return { t: 0, speed: 1 };
    // Scaled the same as everything else in the window, which is not always 1.
    const k = box.height / H;
    const t = Math.max(0, Math.min(duration, (e.clientX - box.left) / k / pps));
    const up = 1 - ((e.clientY - box.top) / k - PAD_Y) / inner;
    return { t, speed: Math.max(0, Math.min(1, up)) * MAX_SPEED };
  };

  // Sorted, and held flat out to the edges, the way speedAt() reads it.
  const sorted = sortedSpeeds(points);
  const line: Array<[number, number]> = [
    [0, y(sorted[0]?.speed ?? 1)],
    ...sorted.map((p): [number, number] => [p.t * pps, y(p.speed)]),
    [width, y(sorted[sorted.length - 1]?.speed ?? 1)],
  ];

  return (
    <div
      className="tl-row tl-curve curve"
      data-tint="motion"
      data-on={selected || undefined}
      data-hidden={hidden || undefined}
      style={{ height: H, width }}
    >
      <svg ref={svg} width={width} height={H}>
        <line className="curve-rule" x1={0} x2={width} y1={y(1)} y2={y(1)} />
        <polyline className="curve-line" points={line.map((p) => p.join()).join(' ')} />
        <rect
          width={width}
          height={H}
          fill="transparent"
          style={{ cursor: locked ? 'default' : 'copy' }}
          onPointerDown={(e) => {
            // The whole row is an editor, so a press here must not also scrub.
            e.stopPropagation();
            onSelectLayer();
            if (locked) return;
            const p = read(e);
            onAddPoint(p.t, p.speed);
          }}
        />
        {points.map((p, i) => (
          <circle
            key={i}
            className="curve-point"
            data-on={i === selectedIdx || undefined}
            cx={p.t * pps}
            cy={y(p.speed)}
            r={POINT_R}
            onPointerDown={(e) => {
              onSelectLayer();
              onSelectPoint(i);
              if (locked) {
                e.stopPropagation();
                return;
              }
              begin(e, (_, move) => {
                const to = read(move);
                onMovePoint(i, to.t, to.speed);
              });
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!locked) onRemovePoint(i);
            }}
          />
        ))}
      </svg>
      <small style={{ top: 3 }}>{MAX_SPEED}×</small>
      <small style={{ bottom: 3 }}>0×</small>
      {points.length === 0 && (
        <p>{locked ? 'Time Machine is locked' : 'Click to add a point, then drag it for speed'}</p>
      )}
    </div>
  );
}
