import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { OutputSize } from '../types';
import { containRect } from '../render';
import type { ZoomRect } from './types';
import type { GuideSettings } from '../transform/snapEngine';

type Mode = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const HANDLES: { mode: Mode; left: string; top: string; cursor: string }[] = [
  { mode: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
  { mode: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
  { mode: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
  { mode: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
  { mode: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
  { mode: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
  { mode: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
  { mode: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
];

const MIN = 0.03; // min rect size (source-normalised)
const CENTER_SNAP = 0.02; // source-normalised
const ASPECT_SNAP = 0.05; // relative

interface Props {
  rect: ZoomRect;
  srcW: number;
  srcH: number;
  out: OutputSize;
  /** Global guide-lock toggles (shared with the overlay TransformBox). Absent = centre snapping on. */
  settings?: GuideSettings;
  onChange: (rect: ZoomRect) => void;
}

/**
 * Rectangle editor drawn over the full-frame preview: 8 resize handles + body
 * drag, in source-normalised coords. The crop stays axis-aligned (crop
 * semantics), snapping to the frame centre (gated by the shared centre toggles)
 * and always to the output aspect ratio, with guide lines while snapped.
 */
export default function ZoomRectEditor({ rect, srcW, srcH, out, settings, onChange }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: Mode; orig: ZoomRect; startSrc: { x: number; y: number } } | null>(null);
  const [guides, setGuides] = useState({ cx: false, cy: false, ar: false });

  const va = containRect(srcW, srcH, out); // full-source video area within the canvas
  const outAR = out.w / out.h;

  const toSrc = useCallback(
    (clientX: number, clientY: number) => {
      const el = overlayRef.current;
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      const cfx = (clientX - r.left) / r.width;
      const cfy = (clientY - r.top) / r.height;
      return { x: (cfx * out.w - va.dx) / va.dw, y: (cfy * out.h - va.dy) / va.dh };
    },
    [out.w, out.h, va.dx, va.dy, va.dw, va.dh],
  );

  const begin = useCallback(
    (e: ReactPointerEvent, mode: Mode) => {
      e.stopPropagation();
      try {
        overlayRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      drag.current = { mode, orig: rect, startSrc: toSrc(e.clientX, e.clientY) };
    },
    [rect, toSrc],
  );

  const move = useCallback(
    (e: ReactPointerEvent) => {
      const d = drag.current;
      if (!d || e.buttons === 0) return;
      const cur = toSrc(e.clientX, e.clientY);
      const dx = cur.x - d.startSrc.x;
      const dy = cur.y - d.startSrc.y;
      let left = d.orig.x;
      let top = d.orig.y;
      let right = d.orig.x + d.orig.w;
      let bottom = d.orig.y + d.orig.h;

      if (d.mode === 'move') {
        left += dx;
        right += dx;
        top += dy;
        bottom += dy;
      } else {
        if (d.mode.includes('w')) left = Math.min(right - MIN, d.orig.x + dx);
        if (d.mode.includes('e')) right = Math.max(left + MIN, d.orig.x + d.orig.w + dx);
        if (d.mode.includes('n')) top = Math.min(bottom - MIN, d.orig.y + dy);
        if (d.mode.includes('s')) bottom = Math.max(top + MIN, d.orig.y + d.orig.h + dy);
      }

      const g = { cx: false, cy: false, ar: false };
      if (d.mode === 'move') {
        const w = right - left;
        const h = bottom - top;
        const cx = (left + right) / 2;
        const cy = (top + bottom) / 2;
        if ((settings?.centerH ?? true) && Math.abs(cx - 0.5) < CENTER_SNAP) {
          left = 0.5 - w / 2;
          right = 0.5 + w / 2;
          g.cx = true;
        }
        if ((settings?.centerV ?? true) && Math.abs(cy - 0.5) < CENTER_SNAP) {
          top = 0.5 - h / 2;
          bottom = 0.5 + h / 2;
          g.cy = true;
        }
      } else {
        const w = right - left;
        const h = bottom - top;
        const arPx = (w * srcW) / (h * srcH);
        if (h > 0 && Math.abs(arPx - outAR) / outAR < ASPECT_SNAP) {
          const newH = (w * srcW) / (outAR * srcH); // h that makes pixel-AR == output AR
          if (d.mode.includes('n')) top = bottom - newH;
          else bottom = top + newH;
          g.ar = true;
        }
      }

      setGuides(g);
      onChange({ x: left, y: top, w: right - left, h: bottom - top });
    },
    [onChange, outAR, srcH, srcW, toSrc, settings?.centerH, settings?.centerV],
  );

  const end = useCallback((e: ReactPointerEvent) => {
    try {
      overlayRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    drag.current = null;
    setGuides({ cx: false, cy: false, ar: false });
  }, []);

  // box position in canvas fractions
  const boxLeft = ((va.dx + rect.x * va.dw) / out.w) * 100;
  const boxTop = ((va.dy + rect.y * va.dh) / out.h) * 100;
  const boxW = ((rect.w * va.dw) / out.w) * 100;
  const boxH = ((rect.h * va.dh) / out.h) * 100;
  const centerXPct = ((va.dx + 0.5 * va.dw) / out.w) * 100;
  const centerYPct = ((va.dy + 0.5 * va.dh) / out.h) * 100;
  const vaLeft = (va.dx / out.w) * 100;
  const vaTop = (va.dy / out.h) * 100;
  const vaW = (va.dw / out.w) * 100;
  const vaH = (va.dh / out.h) * 100;

  return (
    <div
      ref={overlayRef}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      className="cam-crop"
    >
      {/* source-frame bounds */}
      <div
        className="cam-bounds"
        style={{ left: `${vaLeft}%`, top: `${vaTop}%`, width: `${vaW}%`, height: `${vaH}%` }}
      />
      {/* centre guides */}
      {guides.cx && <i className="cam-guide" data-axis="x" style={{ left: `${centerXPct}%` }} />}
      {guides.cy && <i className="cam-guide" data-axis="y" style={{ top: `${centerYPct}%` }} />}

      {/* the crop rectangle */}
      <div
        onPointerDown={(e) => begin(e, 'move')}
        className="cam-pick cam-window"
        style={{ left: `${boxLeft}%`, top: `${boxTop}%`, width: `${boxW}%`, height: `${boxH}%` }}
      >
        {guides.ar && <output className="cam-angle">Fills the frame</output>}
        {HANDLES.map((h) => (
          <div
            key={h.mode}
            onPointerDown={(e) => begin(e, h.mode)}
            className="cam-corner"
            data-at={h.mode}
            style={{ left: h.left, top: h.top, cursor: h.cursor }}
          />
        ))}
      </div>
    </div>
  );
}
