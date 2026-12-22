// ===== The timeline =====
//
// A ruler, any markers, the clips, then a row for each layer:
//   - caption (boil):        a bar with a handle at either end
//   - caption (typewriter):  the same, divided into typing / hold / (delete)
//   - both carry the marks on their words (highlight / underline)
//   - banner:                slide-in → hold → fade-out, with a line where it freezes;
//                            dragging it moves the freeze
//   - zoom:                  one track of keyframes, each a block for the move and a
//                            band for as long as it then holds
//   - time machine:          a speed curve (SpeedCurveRow)
//   - everything else:       a bar that moves, and stretches from its end
//
// Every row is drawn for every layer, hidden ones included: the row is how you find
// a hidden layer again. Hidden rows are dimmed; LOCKED ones still select (so you can
// reach the inspector and unlock) but refuse every drag. `grab` is the only way one
// starts, and it is what checks.

import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import Glyph from '../../ios/Glyph';
import Scroll from '../../ios/Scroll';
import type { GlyphName } from '../../ios/glyphs';
import type { Attachment, CaptionEl } from '../captions/types';
import { elementEnd as captionEnd, staticWindowOf } from '../captions/types';
import type { ZoomKeyframe } from '../zoom/types';
import { sortedZooms } from '../zoom/types';
import type { GuideSettings, TimeSnapTarget } from '../transform/snapEngine';
import { snapTime } from '../transform/snapEngine';
import type { Marker } from './markers';
import SpeedCurveRow from './SpeedCurveRow';
import ClipLane, { TrackWave } from './ClipLane';
import type { BeginDrag, ClipExtent } from './ClipLane';
import { kindOf, layerLabel } from './kinds';
import { markLabel, marksFor } from './ruler';
import type { SketchElement } from '../sketch/types';
import type { Highlighter } from '../highlight/types';
import type { DramaticWord } from '../dramatic/types';
import { elementEnd as dramaticEnd } from '../dramatic/types';
import type { StickerElement } from '../sticker/types';
import type { MusicElement } from '../music/types';
import type {
  BannerLayer,
  CaptionLayer,
  DramaticLayer,
  HighlighterLayer,
  Layer,
  MusicLayer,
  SketchLayer,
  StickerLayer,
  ZoomLayer,
} from './types';
import { dramaticSpans, layerSpan } from './types';

const MIN_DURATION = 0.2;
const MIN_ATTACH_DURATION = 0.2;
const MIN_ZOOM_DURATION = 0.1;

export const MAX_ZOOM = 40;
/** Kept clear at both ends, so that nothing right at one is cut off, px. */
const GUTTER = 14;
/** And after the last clip, for the button that adds another, px. */
const TAIL = 46;
/** How near something has to be before it is locked onto, px. */
const PULL = 7;
/** No bar is ever too small to press, px. */
const MIN_BAR = 12;
const BAR_H = 34;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(Math.max(min, max), v));
}

/** Layer kinds that pack into shared rows when they don't overlap in time. */
const PACKABLE_KINDS = new Set<Layer['kind']>(['caption', 'music']);

/**
 * Greedy interval packing (classic "minimum platforms" scheduling): assign
 * each item the earliest lane whose last occupant ends at or before it
 * starts. Items are packed in START-time order for a minimal lane count.
 * Returns a map from layer id to its lane index.
 */
function packLanes(items: Layer[]): Map<string, number> {
  const laneEnds: number[] = [];
  const laneOf = new Map<string, number>();
  const sorted = [...items].sort((a, b) => layerSpan(a).start - layerSpan(b).start);
  for (const item of sorted) {
    const { start, end } = layerSpan(item);
    let lane = laneEnds.findIndex((e) => start >= e);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    laneOf.set(item.id, lane);
  }
  return laneOf;
}

/**
 * Group rows for display: captions and audio tracks that don't overlap in
 * time are packed into shared rows automatically (front-first order
 * preserved; packing is computed separately per kind, so a caption never
 * shares a row with an audio track). Every other layer keeps its own row —
 * as does any caption/audio track once it overlaps its row-mates in time.
 */
function groupIntoRows(layers: Layer[]): Layer[][] {
  const lanesByKind = new Map<Layer['kind'], Map<string, number>>();
  for (const kind of PACKABLE_KINDS) lanesByKind.set(kind, packLanes(layers.filter((l) => l.kind === kind)));

  const rowIndexByKey = new Map<string, number>();
  const rows: Layer[][] = [];
  for (const l of layers) {
    const lane = PACKABLE_KINDS.has(l.kind) ? lanesByKind.get(l.kind)!.get(l.id) : undefined;
    if (lane != null) {
      const key = `${l.kind}:${lane}`;
      const existing = rowIndexByKey.get(key);
      if (existing !== undefined) {
        rows[existing].push(l);
        continue;
      }
      rowIndexByKey.set(key, rows.length);
    }
    rows.push([l]);
  }
  return rows;
}

interface Props {
  duration: number;
  layers: Layer[]; // display order (row order)
  currentSec: number;
  /** 1 fits everything in; more spreads it out, to be scrolled through. */
  zoom: number;
  onZoom: (zoom: number) => void;
  selectedLayerId: string | null;
  selectedAttachmentId: string | null;
  selectedZoomKfId: string | null;
  selectedSpeedIdx: number | null;
  /** Base clips as OUTPUT-time extents, in sequence order. */
  clipExtents: ClipExtent[];
  /** Clip-boundary times (OUTPUT seconds) for temporal snapping. */
  clipEdges: number[];
  /** Clips hold positions of their own rather than following one another. */
  clipsPinned: boolean;
  selectedClipId: string | null;
  /** Boundary index (== the INCOMING clip's index) whose transition is selected. */
  selectedCut: number | null;
  /** Goes after the last clip. */
  addClip: ReactNode;
  getClipBlob: (srcId: string) => Blob | undefined;
  getMusicBlob: (srcId: string) => Blob | undefined;
  onSelectClip: (id: string) => void;
  /** Move a clip so it starts at this OUTPUT second (streamed during the drag). */
  onMoveClip: (id: string, outputStart: number) => void;
  onTrimClip: (id: string, patch: { in?: number; out?: number; hold?: number }) => void;
  onReorderClip: (from: number, to: number) => void;
  onSelectCut: (index: number) => void;
  onCutLength: (index: number, sec: number) => void;
  /** Timeline markers: pins in their own lane + a guide line down the whole stack. */
  markers: Marker[];
  selectedMarkerId: string | null;
  onSelectMarker: (id: string) => void;
  /** Streamed while a pin is dragged (the history debounce coalesces the burst). */
  onMoveMarker: (id: string, t: number) => void;
  onRemoveMarker: (id: string) => void;
  /** Double-click on the ruler — a plain click still scrubs. */
  onAddMarkerAt: (t: number) => void;
  /** Guide/snap settings (temporal toggles live here too). */
  guideSettings: GuideSettings;
  onScrub: (sec: number) => void;
  onSelectLayer: (id: string) => void;
  onEditCaption: (layerId: string, patch: Partial<CaptionEl>) => void;
  onSelectAttachment: (layerId: string, attId: string) => void;
  onEditAttachment: (layerId: string, attId: string, patch: Partial<Attachment>) => void;
  onEditBanner: (layerId: string, patch: Partial<BannerLayer>) => void;
  onSelectZoomKf: (layerId: string, kfId: string) => void;
  onEditZoomKf: (layerId: string, kfId: string, patch: Partial<ZoomKeyframe>) => void;
  onSelectSpeedPoint: (layerId: string, idx: number) => void;
  onAddSpeedPoint: (layerId: string, t: number, speed: number) => void;
  onMoveSpeedPoint: (layerId: string, idx: number, t: number, speed: number) => void;
  onRemoveSpeedPoint: (layerId: string, idx: number) => void;
  onEditSketch: (layerId: string, patch: Partial<SketchElement>) => void;
  onEditHighlighter: (layerId: string, patch: Partial<Highlighter>) => void;
  onEditDramatic: (layerId: string, patch: Partial<DramaticWord>) => void;
  onEditSticker: (layerId: string, patch: Partial<StickerElement>) => void;
  onEditMusic: (layerId: string, patch: Partial<MusicElement>) => void;
}

type RangeLayer = SketchLayer | HighlighterLayer | DramaticLayer | StickerLayer | MusicLayer;

export default function ProjectTimeline(props: Props) {
  const {
    duration,
    layers,
    currentSec,
    zoom,
    onZoom,
    selectedLayerId,
    clipExtents,
    clipEdges,
    markers,
    guideSettings,
    onScrub,
    onSelectLayer,
  } = props;
  const pane = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [paneW, setPaneW] = useState(600);
  useLayoutEffect(() => {
    const el = pane.current;
    if (!el) return;
    const measure = () => setPaneW(el.clientWidth);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, []);

  // ---- scale ----
  // Dragging the end of the last clip changes how long the video is, and with it
  // how much a pixel is worth. That has to wait for the drag to be over, or the end
  // would run away from the pointer.
  const [held, setHeld] = useState<number | null>(null);
  const [settling, setSettling] = useState(false);
  const dur = Math.max(0.001, duration);
  const span = Math.max(dur, held ?? 0);
  const pps = (Math.max(80, paneW - 2 * GUTTER - TAIL) * zoom) / span;

  const letGo = () => {
    setHeld(null);
    if (held !== null && Math.abs(held - dur) > 1e-3) setSettling(true);
  };
  useEffect(() => {
    if (!settling) return;
    const id = setTimeout(() => setSettling(false), 340);
    return () => clearTimeout(id);
  }, [settling]);

  /** The moment under a point on the screen, unclamped. */
  const secAt = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    return box ? (clientX - box.left) / pps : 0;
  };

  // ---- zooming ----
  // Around the pointer if that is what asked for it, else the playhead if it is in
  // view, else the middle.
  const anchor = useRef<{ sec: number; px: number } | null>(null);
  const shownPps = useRef(pps);
  useLayoutEffect(() => {
    const el = pane.current;
    const was = shownPps.current;
    if (!el || was === pps) return;
    shownPps.current = pps;
    let at = anchor.current;
    anchor.current = null;
    if (!at) {
      const px = currentSec * was + GUTTER - el.scrollLeft;
      const middle = el.clientWidth / 2;
      at =
        px >= 0 && px <= el.clientWidth
          ? { sec: currentSec, px }
          : { sec: (el.scrollLeft + middle - GUTTER) / was, px: middle };
    }
    el.scrollLeft = at.sec * pps + GUTTER - at.px;
  }, [pps, currentSec]);

  /** Scales what is at `from` on the screen by `factor`, and puts it at `to`. */
  const zoomBy = useRef<(factor: number, from: number, to?: number) => void>(null);
  useLayoutEffect(() => {
    zoomBy.current = (factor, from, to = from) => {
      const el = pane.current;
      if (!el) return;
      const left = el.getBoundingClientRect().left;
      const next = clamp(1, MAX_ZOOM, zoom * factor);
      if (next === zoom) {
        el.scrollLeft += from - to;
        return;
      }
      anchor.current = { sec: (el.scrollLeft + from - left - GUTTER) / pps, px: to - left };
      onZoom(next);
    };
  });
  // Both of these are the browser's own zoom unless they are stopped, and React
  // listens too passively to stop them.
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomBy.current?.(Math.exp(-e.deltaY * 0.012), e.clientX);
      } else if (!e.deltaX && !e.shiftKey && el.scrollHeight <= el.clientHeight) {
        // A mouse's wheel only goes up and down. With no rows out of sight that way,
        // it goes along the timeline.
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    /** How far apart two fingers were, and the middle of them. */
    let was: { spread: number; x: number } | null = null;
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        was = null;
        return;
      }
      e.preventDefault();
      const [a, b] = e.touches;
      const now = {
        spread: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
        x: (a.clientX + b.clientX) / 2,
      };
      if (was) zoomBy.current?.(now.spread / was.spread, was.x, now.x);
      was = now;
    };
    const onLift = () => {
      was = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouch, { passive: false });
    el.addEventListener('touchend', onLift);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouch);
      el.removeEventListener('touchend', onLift);
    };
  }, []);

  // Keep the playhead in view as it moves.
  useEffect(() => {
    const el = pane.current;
    if (!el || zoom <= 1) return;
    const x = currentSec * pps + GUTTER;
    const margin = 28;
    if (x < el.scrollLeft + margin) el.scrollLeft = x - margin;
    else if (x > el.scrollLeft + el.clientWidth - margin) el.scrollLeft = x - el.clientWidth + margin;
  }, [currentSec, zoom, pps]);

  // And the row of whatever is selected, which may only just have been added.
  useEffect(() => {
    const el = pane.current;
    const row = el?.querySelector<HTMLElement>('.tl-row:is(:has([aria-pressed="true"]), [data-on])');
    if (!el || !row) return;
    const over = el.querySelector<HTMLElement>('.tl-top')?.offsetHeight ?? 0;
    const most = row.offsetTop - over - 3;
    const least = row.offsetTop + row.offsetHeight + 10 - el.clientHeight;
    if (el.scrollTop > most) el.scrollTo({ top: most, behavior: 'smooth' });
    else if (el.scrollTop < least) el.scrollTo({ top: least, behavior: 'smooth' });
  }, [selectedLayerId, layers.length]);

  // ---- dragging, and scrubbing where there is nothing to drag ----
  const drag = useRef<{
    x: number;
    move: (delta: number, e: ReactPointerEvent) => void;
    done?: () => void;
  } | null>(null);
  const [snapGuide, setSnapGuide] = useState<number | null>(null);

  const begin: BeginDrag = (e, move, done) => {
    e.stopPropagation();
    capture(e.currentTarget, e.pointerId);
    drag.current = { x: e.clientX, move, done };
  };

  /** Select a layer and, unless it is locked, start dragging it. */
  const grab = (e: ReactPointerEvent, layer: Layer, move: (delta: number) => void) => {
    onSelectLayer(layer.id);
    if (layer.locked) e.stopPropagation();
    else begin(e, move);
  };

  // Moves are taken once a frame, and the compositor only ever seeks to the newest,
  // so a fast scrub lands where it is instead of working through where it has been.
  const scrub = useRef<{ frame: number; sec: number } | null>(null);

  const onDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    capture(e.currentTarget, e.pointerId);
    scrub.current = { frame: 0, sec: 0 };
    onScrub(clamp(0, dur, secAt(e.clientX)));
  };
  const onMove = (e: ReactPointerEvent) => {
    if (e.buttons === 0) return;
    const d = drag.current;
    if (d) {
      d.move((e.clientX - d.x) / pps, e);
      return;
    }
    const s = scrub.current;
    if (!s) return;
    s.sec = clamp(0, dur, secAt(e.clientX));
    if (!s.frame) {
      s.frame = requestAnimationFrame(() => {
        s.frame = 0;
        onScrub(s.sec);
      });
    }
  };
  const onUp = () => {
    drag.current?.done?.();
    drag.current = null;
    const s = scrub.current;
    scrub.current = null;
    if (s?.frame) {
      cancelAnimationFrame(s.frame);
      onScrub(s.sec);
    }
    setSnapGuide(null);
    letGo();
  };
  useEffect(
    () => () => {
      if (scrub.current?.frame) cancelAnimationFrame(scrub.current.frame);
    },
    [],
  );

  // ---- temporal snapping (time-domain twin of the spatial guide locks) ----
  //
  // The thing being dragged has to be left out of its own anchors, a marker as much
  // as a layer or a clip: where it is changes as the drag goes on, so it would lock
  // onto where the frame before had put it and never get any further.
  const snap = (value: number, except: { layer?: string; marker?: string; clip?: string }): number => {
    const targets: TimeSnapTarget[] = [];
    if (except.clip) {
      targets.push({ t: 0, kind: 'clip' });
      for (const c of clipExtents) {
        if (c.id !== except.clip) targets.push({ t: c.start, kind: 'clip' }, { t: c.end, kind: 'clip' });
      }
    } else {
      for (const t of clipEdges) targets.push({ t, kind: 'clip' });
    }
    for (const l of layers) {
      if (l.id === except.layer) continue;
      const s = layerSpan(l);
      targets.push({ t: s.start, kind: 'element' }, { t: s.end, kind: 'element' });
    }
    targets.push({ t: currentSec, kind: 'playhead' });
    for (const m of markers) if (m.id !== except.marker) targets.push({ t: m.t, kind: 'marker' });
    const r = snapTime(value, targets, PULL / pps, guideSettings);
    setSnapGuide(r.hit ? r.t : null);
    return r.t;
  };

  // ---- what each kind of row does when it is dragged ----
  const dragCaption = (layer: CaptionLayer, part: 'start' | 'end' | 'body' | 'div1' | 'div2') => {
    const { onEditCaption } = props;
    const o = layer.el;
    const to = (sec: number) => snap(sec, { layer: layer.id });
    return (delta: number) => {
      if (o.kind === 'boil') {
        if (part === 'start') {
          onEditCaption(layer.id, { start: clamp(0, o.end - MIN_DURATION, to(o.start + delta)) });
        } else if (part === 'end') {
          onEditCaption(layer.id, { end: clamp(o.start + MIN_DURATION, dur, to(o.end + delta)) });
        } else {
          const len = o.end - o.start;
          const s = clamp(0, dur - len, to(o.start + delta));
          onEditCaption(layer.id, { start: s, end: s + len });
        }
        return;
      }
      const del = o.deleteEnabled ? o.deleteDur : 0;
      const total = o.typingDur + o.holdDur + del;
      if (part === 'body' || part === 'start') {
        onEditCaption(layer.id, { start: clamp(0, dur - total, to(o.start + delta)) });
      } else if (part === 'end') {
        const base = o.start + o.typingDur + (o.deleteEnabled ? o.holdDur : 0);
        const last = o.deleteEnabled ? o.deleteDur : o.holdDur;
        const len = clamp(MIN_DURATION, dur - base, to(base + last + delta) - base);
        onEditCaption(layer.id, o.deleteEnabled ? { deleteDur: len } : { holdDur: len });
      } else if (part === 'div1') {
        const most = dur - o.start - o.holdDur - del;
        onEditCaption(layer.id, { typingDur: clamp(MIN_DURATION, most, o.typingDur + delta) });
      } else {
        const most = dur - o.start - o.typingDur - del;
        onEditCaption(layer.id, { holdDur: clamp(MIN_DURATION, most, o.holdDur + delta) });
      }
    };
  };

  const grabAttachment = (
    e: ReactPointerEvent,
    layer: CaptionLayer,
    att: Attachment,
    part: 'move' | 'end',
  ) => {
    props.onSelectAttachment(layer.id, att.id);
    if (layer.locked) {
      e.stopPropagation(); // the lock covers what is on the words too
      return;
    }
    const w = staticWindowOf(layer.el);
    const room = w ? w.end - w.start : att.duration;
    begin(e, (delta) => {
      props.onEditAttachment(
        layer.id,
        att.id,
        part === 'move'
          ? { startInStatic: clamp(0, Math.max(0, room - att.duration), att.startInStatic + delta) }
          : { duration: clamp(MIN_ATTACH_DURATION, room - att.startInStatic, att.duration + delta) },
      );
    });
  };

  const grabKeyframe = (
    e: ReactPointerEvent,
    layer: ZoomLayer,
    kf: ZoomKeyframe,
    part: 'move' | 'end',
  ) => {
    props.onSelectZoomKf(layer.id, kf.id);
    if (layer.locked) {
      e.stopPropagation();
      return;
    }
    begin(e, (delta) => {
      props.onEditZoomKf(
        layer.id,
        kf.id,
        part === 'move'
          ? { start: clamp(0, dur - MIN_ZOOM_DURATION, snap(kf.start + delta, { layer: layer.id })) }
          : { duration: clamp(MIN_ZOOM_DURATION, dur - kf.start, kf.duration + delta) },
      );
    });
  };

  /** What `end` stretches: a sketch's freeze, a sticker's hold, a track's length. */
  const trailOf = (l: RangeLayer) =>
    l.kind === 'sketch'
      ? l.el.freezeDur
      : l.kind === 'sticker'
        ? l.el.hold
        : l.kind === 'music'
          ? l.el.dur
          : l.el.duration;

  const dragRange = (layer: RangeLayer, part: 'move' | 'end') => {
    const start = layer.el.start;
    const trail = trailOf(layer);
    /** Before the part that stretches. */
    const head = layer.kind === 'sketch' ? layer.el.animationDur : 0;
    let minStart = 0;
    let maxStart = Math.max(0, dur - head - trail);
    let maxTrail = dur;
    if (layer.kind === 'dramatic') {
      // Two words are never up at once: stop at the neighbours.
      const end = dramaticEnd(layer.el);
      let prevEnd = 0;
      let nextStart = dur;
      for (const s of dramaticSpans(layers, layer.id)) {
        if (s.start <= start && s.end <= end) prevEnd = Math.max(prevEnd, s.end);
        if (s.start >= end || s.start > start) nextStart = Math.min(nextStart, s.start);
      }
      minStart = prevEnd;
      maxStart = Math.max(prevEnd, nextStart - layer.el.duration);
      maxTrail = Math.max(MIN_DURATION, nextStart - start);
    }
    const edit = (move: { start: number } | null, len: number) => {
      const { id } = layer;
      if (layer.kind === 'sketch') props.onEditSketch(id, move ?? { freezeDur: len });
      else if (layer.kind === 'highlighter') props.onEditHighlighter(id, move ?? { duration: len });
      else if (layer.kind === 'sticker') props.onEditSticker(id, move ?? { hold: len });
      else if (layer.kind === 'music') props.onEditMusic(id, move ?? { dur: len });
      else props.onEditDramatic(id, move ?? { duration: len });
    };
    return (delta: number) => {
      if (part === 'move') {
        edit({ start: clamp(minStart, maxStart, snap(start + delta, { layer: layer.id })) }, trail);
      } else {
        const end = snap(start + head + trail + delta, { layer: layer.id });
        edit(null, clamp(MIN_DURATION, maxTrail, end - start - head));
      }
    };
  };

  // ---- drawing them ----
  const barProps = (layer: Layer, from: number, to: number) => ({
    layer,
    left: from * pps,
    width: (to - from) * pps,
    selected: layer.id === selectedLayerId,
    onSelect: () => onSelectLayer(layer.id),
  });

  const captionBar = (layer: CaptionLayer) => {
    const el = layer.el;
    const end = captionEnd(el);
    const typed = el.kind === 'typewriter' ? el : null;
    const still = staticWindowOf(el);
    return [
      <Bar
        key={layer.id}
        {...barProps(layer, el.start, end)}
        onBody={(e) => grab(e, layer, dragCaption(layer, 'body'))}
        onStart={(e) => grab(e, layer, dragCaption(layer, 'start'))}
        onEnd={(e) => grab(e, layer, dragCaption(layer, 'end'))}
      >
        {typed && (
          <>
            <i className="bar-part" style={{ width: typed.typingDur * pps }} />
            <i
              className="bar-split"
              style={{ left: typed.typingDur * pps }}
              onPointerDown={(e) => grab(e, layer, dragCaption(layer, 'div1'))}
            />
            {typed.deleteEnabled && (
              <>
                <i className="bar-part" style={{ right: 0, width: typed.deleteDur * pps }} />
                <i
                  className="bar-split"
                  style={{ left: (typed.typingDur + typed.holdDur) * pps }}
                  onPointerDown={(e) => grab(e, layer, dragCaption(layer, 'div2'))}
                />
              </>
            )}
          </>
        )}
      </Bar>,
      ...(still ? el.attachments : []).map((att) => {
        const from = (still?.start ?? 0) + att.startInStatic;
        const to = Math.min(still?.end ?? 0, from + att.duration);
        return (
          <i
            key={att.id}
            className="bar-mark"
            data-on={att.id === props.selectedAttachmentId || undefined}
            title={att.type === 'underline' ? 'Underline' : 'Highlight'}
            style={{ left: from * pps, width: Math.max(8, (to - from) * pps), background: att.color }}
            onPointerDown={(e) => grabAttachment(e, layer, att, 'move')}
          >
            <i onPointerDown={(e) => grabAttachment(e, layer, att, 'end')} />
          </i>
        );
      }),
    ];
  };

  const rangeBar = (layer: RangeLayer, extra?: { fade?: [number, number]; inside?: ReactNode }) => {
    const { start, end } = layerSpan(layer);
    return (
      <Bar
        key={layer.id}
        {...barProps(layer, start, end)}
        fade={extra?.fade}
        onBody={(e) => grab(e, layer, dragRange(layer, 'move'))}
        onEnd={(e) => grab(e, layer, dragRange(layer, 'end'))}
      >
        {extra?.inside}
      </Bar>
    );
  };

  const drawn = (layer: Layer): ReactNode => {
    switch (layer.kind) {
      case 'caption':
        return captionBar(layer);
      case 'music': {
        const m = layer.el;
        return rangeBar(layer, {
          inside: (
            <TrackWave
              srcId={m.srcId}
              from={m.in}
              to={m.out}
              length={m.dur}
              loop={m.loop}
              height={BAR_H}
              getBlob={props.getMusicBlob}
            />
          ),
        });
      }
      case 'banner': {
        const { start, end } = layerSpan(layer);
        return (
          <Bar
            {...barProps(layer, start, end)}
            onBody={(e) =>
              grab(e, layer, (delta) =>
                props.onEditBanner(layer.id, {
                  freeze: clamp(0, dur, snap(layer.freeze + delta, { layer: layer.id })),
                }),
              )
            }
          >
            <i className="bar-freeze" style={{ left: (layer.freeze - start) * pps }} />
          </Bar>
        );
      }
      case 'sketch':
        return rangeBar(layer, {
          inside: <i className="bar-part" style={{ width: layer.el.animationDur * pps }} />,
        });
      case 'highlighter':
        return rangeBar(layer, { fade: [layer.el.sweepIn, layer.el.sweepOut] });
      case 'dramatic':
        return rangeBar(layer, { fade: [layer.el.fadeIn, layer.el.fadeOut] });
      case 'sticker':
        return rangeBar(layer);
      case 'zoom': {
        const frames = sortedZooms(layer.keyframes);
        if (frames.length === 0) {
          return (
            <button className="tl-ghost" data-tint="motion" onClick={() => onSelectLayer(layer.id)}>
              <Glyph name="zoom-in" size={14} weight={2.2} /> No zooms yet
            </button>
          );
        }
        return frames.map((kf, i) => {
          const end = kf.start + kf.duration;
          const until = Math.max(end, frames[i + 1]?.start ?? dur);
          return [
            <i
              key={`${kf.id}-hold`}
              className="bar-hold"
              data-tint="motion"
              data-hidden={layer.hidden || undefined}
              style={{ left: end * pps, width: Math.max(0, until - end) * pps }}
              onPointerDown={(e) => {
                e.stopPropagation();
                props.onSelectZoomKf(layer.id, kf.id);
              }}
            />,
            <Bar
              key={kf.id}
              {...barProps(layer, kf.start, end)}
              label={`${i + 1}`}
              selected={kf.id === props.selectedZoomKfId}
              onSelect={() => props.onSelectZoomKf(layer.id, kf.id)}
              onBody={(e) => grabKeyframe(e, layer, kf, 'move')}
              onEnd={(e) => grabKeyframe(e, layer, kf, 'end')}
            />,
          ];
        });
      }
      case 'timemachine':
        return null; // a row of its own
    }
  };

  const rows = useMemo(() => groupIntoRows(layers), [layers]);
  const at = currentSec * pps;

  return (
    <Scroll className="tl" ref={pane} sideways data-settling={settling || undefined}>
      <div
        className="tl-content"
        style={{ width: span * pps + 2 * GUTTER + TAIL, paddingInline: GUTTER }}
        onPointerDownCapture={() => setHeld(dur)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div className="tl-top">
          <div ref={track} onDoubleClick={(e) => props.onAddMarkerAt(clamp(0, dur, secAt(e.clientX)))}>
            <Ruler pps={pps} until={(paneW * Math.max(1, zoom)) / pps} />
          </div>
          {markers.length > 0 && (
            <div className="tl-pins">
              {markers.map((m) => (
                <button
                  key={m.id}
                  className="pin"
                  aria-pressed={m.id === props.selectedMarkerId}
                  title={m.label || 'Marker'}
                  style={{ left: m.t * pps, '--pin': m.color } as CSSProperties}
                  onPointerDown={(e) => {
                    props.onSelectMarker(m.id);
                    begin(e, (delta) =>
                      props.onMoveMarker(m.id, clamp(0, dur, snap(m.t + delta, { marker: m.id }))),
                    );
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    props.onRemoveMarker(m.id);
                  }}
                >
                  <Glyph name="bookmark" size={13} filled />
                  {m.label}
                </button>
              ))}
            </div>
          )}
          <ClipLane
            extents={clipExtents}
            pps={pps}
            selectedClipId={props.selectedClipId}
            selectedCut={props.selectedCut}
            pinned={props.clipsPinned}
            begin={begin}
            snap={(sec, clip) => snap(sec, { clip })}
            getClipBlob={props.getClipBlob}
            onSelectClip={props.onSelectClip}
            onMoveClip={props.onMoveClip}
            onTrimClip={props.onTrimClip}
            onReorderClip={props.onReorderClip}
            onSelectCut={props.onSelectCut}
            onCutLength={props.onCutLength}
          />
          <div
            className="tl-add"
            style={{ left: Math.max(0, ...clipExtents.map((c) => c.end)) * pps + GUTTER + 7 }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {props.addClip}
          </div>
        </div>

        {rows.map((row) => {
          const [first] = row;
          if (first.kind === 'timemachine') {
            return (
              <SpeedCurveRow
                key={first.id}
                points={first.points}
                duration={dur}
                pps={pps}
                selected={first.id === selectedLayerId}
                selectedIdx={props.selectedSpeedIdx}
                locked={first.locked}
                hidden={first.hidden}
                begin={begin}
                onSelectLayer={() => onSelectLayer(first.id)}
                onAddPoint={(t, speed) => props.onAddSpeedPoint(first.id, t, speed)}
                onMovePoint={(idx, t, speed) => props.onMoveSpeedPoint(first.id, idx, t, speed)}
                onRemovePoint={(idx) => props.onRemoveSpeedPoint(first.id, idx)}
                onSelectPoint={(idx) => props.onSelectSpeedPoint(first.id, idx)}
              />
            );
          }
          return (
            <div key={row.map((l) => l.id).join('+')} className="tl-row" style={{ height: BAR_H }}>
              {row.map((layer) => (
                <Fragment key={layer.id}>{drawn(layer)}</Fragment>
              ))}
            </div>
          );
        })}
        {layers.length === 0 && (
          <p className="tl-empty">Captions, stickers and music go here.</p>
        )}

        {markers.map((m) => (
          <i
            key={m.id}
            className="tl-line"
            data-on={m.id === props.selectedMarkerId || undefined}
            style={{ left: m.t * pps + GUTTER, background: m.color }}
          />
        ))}
        {snapGuide !== null && (
          <i className="tl-line tl-snap" style={{ left: snapGuide * pps + GUTTER }} />
        )}
        <i className="tl-playhead" style={{ left: at + GUTTER }} />
      </div>
    </Scroll>
  );
}

/** So that a drag carries on wherever the pointer goes. */
function capture(el: Element, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* It has already been let go. */
  }
}

/** One layer, for as long as it is on screen. */
function Bar({
  layer,
  left,
  width,
  selected,
  label,
  fade,
  onSelect,
  onBody,
  onStart,
  onEnd,
  children,
}: {
  layer: Layer;
  left: number;
  width: number;
  selected: boolean;
  /** Instead of the layer's own. */
  label?: string;
  /** Seconds it takes to come up, and to go. */
  fade?: [number, number];
  onSelect: () => void;
  onBody: (e: ReactPointerEvent) => void;
  onStart?: (e: ReactPointerEvent) => void;
  onEnd?: (e: ReactPointerEvent) => void;
  children?: ReactNode;
}) {
  const kind = kindOf(layer);
  const { start, end } = layerSpan(layer);
  const part = (sec: number) => `${clamp(0, 50, (100 * sec) / Math.max(0.001, end - start))}%`;
  const state: GlyphName | null = layer.locked ? 'lock' : layer.hidden ? 'eye-off' : null;
  return (
    <div
      className="bar"
      role="button"
      tabIndex={0}
      aria-label={`${kind.name}: ${label ?? layerLabel(layer)}`}
      aria-pressed={selected}
      data-tint={kind.tint}
      data-hidden={layer.hidden || undefined}
      data-locked={layer.locked || undefined}
      style={
        {
          left,
          width: Math.max(MIN_BAR, width),
          ...(fade && { '--in': part(fade[0]), '--out': part(fade[1]) }),
        } as CSSProperties
      }
      onPointerDown={onBody}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect();
      }}
    >
      {children}
      <span className="bar-label">
        <Glyph name={state ?? kind.glyph} size={14} weight={2.2} />
        {label ?? layerLabel(layer)}
      </span>
      {onStart && <i className="bar-grip" data-end="start" onPointerDown={onStart} />}
      {onEnd && <i className="bar-grip" data-end="end" onPointerDown={onEnd} />}
    </div>
  );
}

const Ruler = memo(function Ruler({ pps, until }: { pps: number; until: number }) {
  const { step, parts } = marksFor(pps);
  const marks = Array.from({ length: Math.floor(until / step) + 1 }, (_, i) => i * step);
  return (
    <div className="ruler" style={{ '--tick': `${(step * pps) / parts}px` } as CSSProperties}>
      {marks.map((sec) => (
        <span key={sec} style={{ left: sec * pps }}>
          {markLabel(sec, step)}
        </span>
      ))}
    </div>
  );
});
