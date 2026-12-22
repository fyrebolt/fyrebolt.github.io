// ===== The video itself, along the timeline =====
//
// Every clip in the sequence as a strip of its own frames, with its sound drawn
// along the bottom. The selected one has handles to trim it by, and the way into
// each clip from the one before sits on the cut between them.
//
//   - press a clip          → select it
//   - drag it sideways      → move it in time (its ends lock to the usual anchors)
//   - hold it, then drag    → pick it up and put it somewhere else in the order
//   - drag a handle         → trim, or for a still, set how long it is up
//   - drag a cut sideways   → how long its transition takes
//
// Clips may overlap in time, so the lane PACKS them into sub-rows: anything that
// would collide moves down a row, top-most (highest z) first. A plain sequence
// never collides and so is one row tall.

import { memo, useEffect, useMemo, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import Glyph from '../../ios/Glyph';
import type { ClipKind } from './clips';
import type { Filmstrip } from './filmstrip';
import { frameAt, getFilmstrip } from './filmstrip';
import type { TransitionKind } from './transitions';
import { glyphOf, labelOf, MIN_TRANSITION_DUR } from './transitions';
import type { Waveform } from './waveform';
import { getWaveform, waveformPolygon } from './waveform';

export interface ClipExtent {
  id: string;
  srcId: string;
  name: string;
  kind: ClipKind;
  /** Trim in/out in SOURCE seconds. */
  inSec: number;
  outSec: number;
  /** OUTPUT-time extent of the clip on the shared timeline. */
  start: number;
  end: number;
  /** Paint order where clips overlap (higher draws on top). */
  z: number;
  /** Playback rate; 0 is a freeze-frame. */
  speed: number;
  muted: boolean;
  /** How it comes in, if it follows straight on from another, and when. */
  cut: { kind: TransitionKind; from: number; to: number } | null;
}

/**
 * Starts a drag. `move` is given how far it has gone in timeline seconds, `done`
 * runs when it is over. The timeline owns this, so that there is one of it.
 */
export type BeginDrag = (
  e: ReactPointerEvent,
  move: (delta: number, e: ReactPointerEvent) => void,
  done?: () => void,
) => void;

const H = 58; // row height, px
const ROW_GAP = 4;
const WAVE_H = 17;
/** Pointer travel (px) before a press on a clip becomes a move rather than a click. */
const DRAG_SLOP = 4;
/** How long to hold a clip still before it can be put somewhere else, ms. */
const HOLD_MS = 380;
/** The smallest a cut is drawn, px. */
const CUT_W = 22;
const MAX_TILES = 60;

interface Props {
  extents: ClipExtent[];
  /** Pixels to a second. */
  pps: number;
  selectedClipId: string | null;
  selectedCut: number | null;
  /** Clips hold their own positions, so their order no longer says when they play. */
  pinned: boolean;
  begin: BeginDrag;
  snap: (sec: number, exceptClipId: string) => number;
  getClipBlob: (srcId: string) => Blob | undefined;
  onSelectClip: (id: string) => void;
  /** Move a clip so it starts at this OUTPUT second (streamed during the drag). */
  onMoveClip: (id: string, outputStart: number) => void;
  onTrimClip: (id: string, patch: { in?: number; out?: number; hold?: number }) => void;
  onReorderClip: (from: number, to: number) => void;
  onSelectCut: (index: number) => void;
  onCutLength: (index: number, sec: number) => void;
}

/**
 * Assign each clip a sub-row so no two overlapping clips share one. Highest z
 * first, so the clip that draws on top also sits on top here; each takes the
 * first row it fits in. Everything lands in row 0 when nothing overlaps.
 */
function packRows(extents: ClipExtent[]): Map<string, number> {
  const rows: { start: number; end: number }[][] = [];
  const at = new Map<string, number>();
  const order = extents.slice().sort((a, b) => b.z - a.z || a.start - b.start);
  for (const e of order) {
    let row = 0;
    while (rows[row]?.some((s) => e.start < s.end - 1e-4 && e.end > s.start + 1e-4)) row += 1;
    (rows[row] ??= []).push({ start: e.start, end: e.end });
    at.set(e.id, row);
  }
  return at;
}

export default function ClipLane({
  extents,
  pps,
  selectedClipId,
  selectedCut,
  pinned,
  begin,
  snap,
  getClipBlob,
  onSelectClip,
  onMoveClip,
  onTrimClip,
  onReorderClip,
  onSelectCut,
  onCutLength,
}: Props) {
  const rowOf = packRows(extents);
  const rowCount = Math.max(1, ...[...rowOf.values()].map((r) => r + 1));
  /** The clip picked up to be put somewhere else, and where it would go. */
  const [lifted, setLifted] = useState<{ id: string; dx: number; to: number } | null>(null);
  /** The clip whose start is being trimmed, and where its end was. */
  const [trimming, setTrimming] = useState<{ index: number; end: number } | null>(null);

  // Trimming the start makes a clip shorter, and the sequence closes up behind it.
  // Until it is let go the gap is left in front instead, so that the edge being
  // dragged is the one that moves.
  const slack = trimming ? trimming.end - (extents[trimming.index]?.end ?? trimming.end) : 0;
  const pushed = (i: number) => (trimming && i >= trimming.index ? slack : 0);

  const press = (e: ReactPointerEvent, c: ClipExtent, index: number) => {
    onSelectClip(c.id);
    let moved = false;
    let up: { to: number } | null = null;
    const others = extents.filter((o) => o.id !== c.id);
    const timer = window.setTimeout(() => {
      if (moved || pinned || others.length === 0) return;
      up = { to: index };
      setLifted({ id: c.id, dx: 0, to: index });
    }, HOLD_MS);
    begin(
      e,
      (delta) => {
        const dx = delta * pps;
        if (up) {
          const middle = (c.start + c.end) / 2 + delta;
          up.to = others.filter((o) => (o.start + o.end) / 2 < middle).length;
          setLifted({ id: c.id, dx, to: up.to });
          return;
        }
        if (!moved && Math.abs(dx) < DRAG_SLOP) return;
        moved = true;
        // Lock whichever end of it comes near something first.
        const want = Math.max(0, c.start + delta);
        const len = c.end - c.start;
        const byStart = snap(want, c.id);
        const byEnd = byStart === want ? snap(want + len, c.id) - len : byStart;
        onMoveClip(c.id, Math.max(0, byEnd));
      },
      () => {
        clearTimeout(timer);
        setLifted(null);
        if (up && up.to !== index) onReorderClip(index, up.to);
      },
    );
  };

  const trim = (e: ReactPointerEvent, c: ClipExtent, index: number, edge: 'start' | 'end') => {
    const length = c.end - c.start;
    // Seconds of source to one of timeline: a clip at 2× uses it up twice as fast.
    const rate = (c.outSec - c.inSec) / Math.max(1e-3, length);
    if (edge === 'start') {
      setTrimming({ index, end: c.end });
      begin(
        e,
        (delta) => onTrimClip(c.id, { in: c.inSec + delta * rate }),
        () => setTrimming(null),
      );
      return;
    }
    begin(e, (delta) => {
      const by = snap(c.end + delta, c.id) - c.end;
      if (c.speed === 0) onTrimClip(c.id, { hold: length + by });
      else onTrimClip(c.id, { out: c.outSec + by * rate });
    });
  };

  const stretch = (e: ReactPointerEvent, index: number, cut: NonNullable<ClipExtent['cut']>) => {
    onSelectCut(index);
    const box = e.currentTarget.getBoundingClientRect();
    const side = e.clientX < box.left + box.width / 2 ? -1 : 1;
    const from = cut.to - cut.from;
    let moved = false;
    begin(e, (delta) => {
      if (!moved && Math.abs(delta * pps) < DRAG_SLOP) return;
      moved = true;
      // It grows from the middle, so either edge moves half of what it gains.
      onCutLength(index, Math.max(MIN_TRANSITION_DUR, from + 2 * side * delta));
    });
  };

  return (
    <div className="lane" style={{ height: rowCount * H + (rowCount - 1) * ROW_GAP }}>
      {extents.map((c, i) => {
        const left = (c.start + pushed(i)) * pps;
        const width = Math.max(6, (c.end - c.start) * pps - 1.5);
        const on = c.id === selectedClipId;
        const up = lifted?.id === c.id ? lifted : null;
        return (
          <div
            key={c.id}
            className="seg"
            data-on={on || undefined}
            data-up={up ? '' : undefined}
            title={c.name}
            style={{
              left,
              width,
              top: (rowOf.get(c.id) ?? 0) * (H + ROW_GAP),
              height: H,
              transform: up ? `translateX(${up.dx}px) scale(1.04)` : undefined,
            }}
            onPointerDown={(e) => press(e, c, i)}
          >
            <div className="seg-body">
              <Film
                srcId={c.srcId}
                kind={c.kind}
                from={c.inSec}
                to={c.speed === 0 ? c.inSec : c.outSec}
                width={Math.round(width)}
                getClipBlob={getClipBlob}
              />
              {c.kind === 'video' && c.speed !== 0 && (
                <Wave
                  srcId={c.srcId}
                  from={c.inSec}
                  to={c.outSec}
                  silent={c.muted || Math.abs(c.speed - 1) > 0.02}
                  getClipBlob={getClipBlob}
                />
              )}
              {width > 46 && (
                <span className="seg-name">
                  {c.name}
                  {c.speed === 0 ? (
                    <Glyph name="snowflake" size={12} weight={2.4} />
                  ) : (
                    Math.abs(c.speed - 1) > 0.02 && <b>{c.speed}×</b>
                  )}
                </span>
              )}
            </div>
            {on && !up && (
              <>
                {c.kind === 'video' && c.speed !== 0 && (
                  <i
                    className="seg-grip"
                    data-end="start"
                    onPointerDown={(e) => trim(e, c, i, 'start')}
                  />
                )}
                <i className="seg-grip" data-end="end" onPointerDown={(e) => trim(e, c, i, 'end')} />
              </>
            )}
          </div>
        );
      })}

      {extents.map((c, i) => {
        const cut = c.cut;
        if (!cut || lifted) return null;
        // The handles of the clip in hand are where a plain cut's button would be.
        const trimmable = c.id === selectedClipId || extents[i - 1]?.id === selectedClipId;
        if (cut.kind === 'cut' && trimmable) return null;
        const width = Math.max(CUT_W, (cut.to - cut.from) * pps);
        const middle = (cut.from + cut.to) / 2 + pushed(i);
        return (
          <button
            key={c.id}
            className="cut"
            data-plain={cut.kind === 'cut' || undefined}
            aria-pressed={selectedCut === i}
            aria-label={`${labelOf(cut.kind)} into ${c.name}`}
            title={labelOf(cut.kind)}
            style={{
              left: middle * pps - width / 2,
              width,
              top: (rowOf.get(c.id) ?? 0) * (H + ROW_GAP) + (H - WAVE_H - CUT_W) / 2,
            }}
            onPointerDown={(e) => stretch(e, i, cut)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSelectCut(i);
            }}
          >
            <Glyph name={glyphOf(cut.kind)} size={13} weight={2.3} />
          </button>
        );
      })}

      {lifted && <i className="lane-slot" style={{ left: slotAt(extents, lifted) * pps }} />}
    </div>
  );
}

/** Where the clip in hand would go in, in seconds. */
function slotAt(extents: ClipExtent[], { id, to }: { id: string; to: number }): number {
  const others = extents.filter((e) => e.id !== id);
  return to < others.length ? others[to].start : others[others.length - 1].end;
}

/** The clip's own frames, end to end. */
const Film = memo(function Film({
  srcId,
  kind,
  from,
  to,
  width,
  height = H,
  getClipBlob,
}: {
  srcId: string;
  kind: ClipKind;
  from: number;
  to: number;
  width: number;
  height?: number;
  getClipBlob: (srcId: string) => Blob | undefined;
}) {
  const [film, setFilm] = useState<Filmstrip | null>(null);
  useEffect(() => {
    const blob = getClipBlob(srcId);
    if (!blob || kind === 'blank') return;
    let live = true;
    void getFilmstrip(blob, kind).then((f) => {
      if (live) setFilm(f);
    });
    return () => {
      live = false;
    };
  }, [srcId, kind, getClipBlob]);

  if (!film) return null;
  const n = Math.max(1, Math.min(MAX_TILES, Math.ceil(width / (height * film.aspect))));
  return (
    <div className="film" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i
          key={i}
          style={{ backgroundImage: `url(${frameAt(film, from + ((i + 0.5) / n) * (to - from))})` }}
        />
      ))}
    </div>
  );
});

/** Its sound. Decoded once and kept, and only drawn again when the trim changes. */
const Wave = memo(function Wave({
  srcId,
  from,
  to,
  silent,
  getClipBlob,
}: {
  srcId: string;
  from: number;
  to: number;
  silent: boolean;
  getClipBlob: (srcId: string) => Blob | undefined;
}) {
  const wave = useWaveform(srcId, getClipBlob);
  const points = useMemo(
    () => (wave && wave.duration > 0 ? wavePoints(wave, from, to, WAVE_H) : ''),
    [wave, from, to],
  );
  if (!points) return null;
  return (
    <svg
      className="seg-wave"
      data-silent={silent || undefined}
      viewBox={`0 0 100 ${WAVE_H}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <polygon points={points} />
    </svg>
  );
});

const wavePoints = (wave: Waveform, from: number, to: number, height: number) =>
  waveformPolygon(wave, from / wave.duration, to / wave.duration, 100, height);

function useWaveform(srcId: string, getBlob: (srcId: string) => Blob | undefined): Waveform | null {
  const [wave, setWave] = useState<Waveform | null>(null);
  useEffect(() => {
    const blob = getBlob(srcId);
    if (!blob) return;
    let live = true;
    void getWaveform(srcId, blob).then((w) => {
      if (live) setWave(w);
    });
    return () => {
      live = false;
    };
  }, [srcId, getBlob]);
  return wave;
}

/** An audio track's sound, over again as many times as it loops. */
export const TrackWave = memo(function TrackWave({
  srcId,
  from,
  to,
  length,
  loop,
  height,
  getBlob,
}: {
  srcId: string;
  from: number;
  to: number;
  /** Seconds it is placed for. */
  length: number;
  loop: boolean;
  height: number;
  getBlob: (srcId: string) => Blob | undefined;
}) {
  const wave = useWaveform(srcId, getBlob);
  const points = useMemo(
    () => (wave && wave.duration > 0 ? wavePoints(wave, from, to, height) : ''),
    [wave, from, to, height],
  );
  if (!points) return null;
  const once = Math.max(0.05, to - from);
  const times = loop ? Math.min(80, Math.ceil(length / once)) : 1;
  return (
    <svg
      className="bar-wave"
      viewBox={`0 0 ${(100 * length) / once} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      {Array.from({ length: times }, (_, i) => (
        <polygon key={i} points={points} transform={`translate(${100 * i})`} />
      ))}
    </svg>
  );
});
