import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { Button, Segmented, Slider as Track } from '../ios';
import Alert from '../ios/Alert';
import Glyph, { type GlyphName } from '../ios/Glyph';
import Menu, { MenuGroup, MenuItem } from '../ios/Menu';
import Scroll from '../ios/Scroll';
import { useFileDrop } from '../ios/useFileDrop';
import { COMMAND, shortcut } from '../os/device';
import { setFullScreen } from '../os/fullscreen';
import { useAppActive, useSettings } from '../os/hooks';
import { Compositor } from './project/Compositor';
import type { ClipEl } from './project/Compositor';
import ProjectTimeline, { MAX_ZOOM } from './project/ProjectTimeline';
import type { ClipExtent } from './project/ClipLane';
import { forgetWaveform } from './project/waveform';
import ZoomRectEditor from './zoom/ZoomRectEditor';
import TransformBox from './transform/TransformBox';
import type { Transform } from './transform/TransformBox';
import type { Box, GuideSettings, Guide } from './transform/snapEngine';
import { DEFAULT_GUIDES, snapMove } from './transform/snapEngine';
import { measurePlaceableBox } from './transform/measure';
import { fillPlacement, outputSizeFor } from './render';
import { transcodeToMp4, ensureFFmpeg } from './ffmpeg';
import { preloadAllFontPools, FONT_POOLS } from './captions/fonts';
import type { BoilPoolId } from './captions/fonts';
import { createAttachment, staticWindowOf } from './captions/types';
import type { Attachment, AttachmentType, Caption, CaptionEl, TypewriterCaption } from './captions/types';
import FindReplace from './captions/FindReplace';
import HelpPanel from './HelpPanel';
import { replaceAllInText, replaceOneAt } from './captions/search';
import type { CaptionText } from './captions/search';
import { createZoom } from './zoom/types';
import { defaultZoomRect } from './zoom/defaultRect';
import type { ZoomKeyframe, ZoomRect } from './zoom/types';
import { applySpeedRegion, clampSpeed, speedAt, REGION_RAMP, REGION_HOLD, FREEZE_RAMP } from './timemachine/types';
import type { SpeedPoint } from './timemachine/types';
import type { SketchElement, SketchStroke } from './sketch/types';
import type { Highlighter } from './highlight/types';
import { createDramaticWord } from './dramatic/types';
import type { DramaticWord, WordMode } from './dramatic/types';
import type { FillMode, RatioKey, BannerStyle } from './types';
import type {
  BannerLayer,
  CaptionLayer,
  DramaticLayer,
  HighlighterLayer,
  Layer,
  Project,
  SketchLayer,
  Span,
  StickerLayer,
  TimeMachineLayer,
  ZoomLayer,
} from './project/types';
import {
  activeProject,
  bannerLayers,
  zoomLayer,
  timeMachineLayer,
  overlayLayers,
  layerSpan,
  dramaticSpans,
  nextZ,
  createBannerLayer,
  createCaptionLayer,
  createZoomLayer,
  createTimeMachineLayer,
  createSketchLayer,
  createHighlighterLayer,
  createDramaticLayer,
  createStickerLayer,
  createMusicLayer,
} from './project/types';
import type { CropRect, StickerElement } from './sticker/types';
import type { VideoClip } from './project/clips';
import {
  createBlankClip,
  createClip,
  clampHold,
  clipGlyph,
  clipLen,
  clipSpeed,
  clipZ,
  baseDuration,
  isBlank,
  isFrozen,
  isFullCrop,
  isStill,
  layoutClips,
  sizingClip,
  splitClip,
  BLANK_CLIP_LEN,
  FULL_CLIP_CROP,
  MIN_CLIP_LEN,
  IMAGE_CLIP_MAX,
} from './project/clips';
import type { Transition } from './project/transitions';
import {
  clampDuration as clampTransitionDur,
  glyphOf,
  isSequenceEdge,
  randomizeAll as randomizeAllTransitions,
  transitionAt,
  windowAt,
} from './project/transitions';
import type { ColorGrade } from './project/grade';
import { NEUTRAL_GRADE } from './project/grade';
import type { Marker } from './project/markers';
import { createMarker, markerAt, stepMarker } from './project/markers';
import MarkerPanel from './project/panels/MarkerPanel';
import { compileWarp, bannerBlockedSpans, fitBannerFreeze, fitBannerHold } from './project/timeMap';
import { Choice, NumberField, Picker, Section, Slider, Toggle } from './project/ui';
import { FILL_LABELS, FRAME_SEC, RATIO_LABELS, clockTenths, round2 } from './project/constants';
import AddMenu, { type AddClip } from './project/AddMenu';
import Divider from './project/Divider';
import ExportCard, { type ExportStage } from './project/ExportCard';
import InspectorHead from './project/InspectorHead';
import { lengthOf } from './project/media';
import LayerList from './project/LayerList';
import StartScreen from './project/StartScreen';
import { canRename, kindOf, layerLabel, type AddKind } from './project/kinds';
import { NOTHING, selectionAfter } from './project/selection';
import CaptionPanel from './project/panels/CaptionPanel';
import BannerPanel from './project/panels/BannerPanel';
import ZoomPanel from './project/panels/ZoomPanel';
import TimeMachinePanel from './project/panels/TimeMachinePanel';
import SketchPanel from './project/panels/SketchPanel';
import type { Pen } from './project/panels/SketchPanel';
import HighlighterPanel from './project/panels/HighlighterPanel';
import DramaticPanel from './project/panels/DramaticPanel';
import StickerPanel from './project/panels/StickerPanel';
import ClipPanel from './project/panels/ClipPanel';
import ClipSpeedPanel from './project/panels/ClipSpeedPanel';
import ClipPlacementPanel from './project/panels/ClipPlacementPanel';
import TransitionPanel from './project/panels/TransitionPanel';
import GradePanel from './project/panels/GradePanel';
import MusicPanel from './project/panels/MusicPanel';
import type { MusicElement } from './music/types';
import CropEditor from './transform/CropEditor';
import { useHistory } from './project/useHistory';
import type { HistoryApi } from './project/useHistory';
import type { PersistSnapshot, MediaEntry, LoadedProject, LibraryEntry, LibraryMedia } from './project/persist';
import {
  saveSnapshot,
  saveMedia,
  pruneMedia,
  loadProject,
  clearProject,
  referencedSrcIds,
  exportProjectJSON,
  importProjectJSON,
  listLibrary,
  addToLibrary,
  libraryEntryByHash,
  renameLibraryEntry,
  deleteLibraryEntry,
} from './project/persist';
import { hashBlob, makeThumb } from './project/thumbnail';
import LibraryBrowser from './project/LibraryBrowser';

/** A fresh `prefix-…` id. One generator for every id minted in the editor
 *  (clips, clip sources, sticker/music media, layer + element clones). */
function freshId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** True when the key event is aimed at a text field, so editor shortcuts must
 *  stand down and let the browser's native text handling win. */
function isEditableTarget(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

/** Cmd (macOS) or Ctrl (elsewhere) — the editor treats them interchangeably. */
const hasMod = (e: KeyboardEvent): boolean => e.metaKey || e.ctrlKey;

/** First non-overlapping gap of ≥0.6s among dramatic layers, else null. */
function findDramaticGap(spans: Span[], total: number, want: number): { start: number; duration: number } | null {
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  let cursor = 0;
  for (const s of sorted) {
    const gap = s.start - cursor;
    if (gap >= 0.6) return { start: cursor, duration: Math.min(want, gap) };
    cursor = Math.max(cursor, s.end);
  }
  const tail = total - cursor;
  if (tail >= 0.6) return { start: cursor, duration: Math.min(want, tail) };
  return null;
}

type MediaKind = 'video' | 'image' | null;

/** One immutable snapshot of the whole project, for the undo/redo history. */
interface EditorSnapshot {
  clips: VideoClip[];
  layers: Layer[];
  ratio: RatioKey;
  fillMode: FillMode;
  boilPool: BoilPoolId;
  normalize: boolean;
  sfxEnabled: boolean;
  sfxVolume: number;
  imageDuration: number;
  globalGrade: ColorGrade;
  markers: Marker[];
  pen: Pen;
}

/** Layers that carry a free on-canvas placement (box or anchored text). */
type PlaceableLayer = SketchLayer | HighlighterLayer | CaptionLayer | DramaticLayer | StickerLayer;
function isPlaceable(l: Layer | null | undefined): l is PlaceableLayer {
  return (
    !!l &&
    (l.kind === 'sketch' || l.kind === 'highlighter' || l.kind === 'caption' || l.kind === 'dramatic' || l.kind === 'sticker')
  );
}

const GUIDE_TOGGLES: { key: keyof GuideSettings; label: string }[] = [
  { key: 'centerH', label: 'Center Across' },
  { key: 'centerV', label: 'Center Down' },
  { key: 'fitWidth', label: 'Full Width' },
  { key: 'fitHeight', label: 'Full Height' },
  { key: 'border', label: 'Edges' },
  { key: 'object', label: 'Other Layers' },
  { key: 'cursor', label: 'Pointer' },
];

const GUIDES_OFF: GuideSettings = {
  centerH: false,
  centerV: false,
  fitWidth: false,
  fitHeight: false,
  border: false,
  object: false,
  cursor: false,
  snapClips: false,
  snapElements: false,
  snapPlayhead: false,
  snapMarkers: false,
};

const TIME_GUIDE_TOGGLES: { key: keyof GuideSettings; label: string }[] = [
  { key: 'snapClips', label: 'Clips' },
  { key: 'snapElements', label: 'Other Layers' },
  { key: 'snapPlayhead', label: 'Playhead' },
  { key: 'snapMarkers', label: 'Markers' },
];

/** A clip's settings, a tab at a time. A still has no speed, and no sound. */
type ClipTab = 'clip' | 'speed' | 'sound' | 'color';
const CLIP_TABS: { value: ClipTab; label: string }[] = [
  { value: 'clip', label: 'Clip' },
  { value: 'speed', label: 'Speed' },
  { value: 'sound', label: 'Sound' },
  { value: 'color', label: 'Color' },
];

/** The shortest the timeline can be made, and the least it leaves the picture, px. */
const TIMELINE_MIN = 136;
const PICTURE_MIN = 210;

/** Something worth saying, and whether it is still being said. */
interface Notice {
  text: string;
  shown: boolean;
  /** Counts up, so that saying the same thing twice is seen to be twice. */
  n: number;
}
const noticeAfter = (was: Notice, text: string | null): Notice =>
  text === null ? { ...was, shown: false } : { text, shown: true, n: was.n + 1 };

/** Where an asset from the library is being inserted (decides filter + decode). */
type LibraryIntent = 'clip' | 'sticker-image' | 'sticker-video' | 'music';
/** Which library media kinds are valid to reuse for each intent. */
const LIBRARY_INTENT_MEDIA: Record<LibraryIntent, LibraryMedia[]> = {
  clip: ['video', 'image'],
  'sticker-image': ['image'],
  'sticker-video': ['video'],
  music: ['audio'],
};
/** MIME-type prefixes accepted when a file is dropped onto the library browser. */
const LIBRARY_INTENT_ACCEPT: Record<LibraryIntent, string[]> = {
  clip: ['image', 'video'],
  'sticker-image': ['image'],
  'sticker-video': ['video'],
  music: ['audio'],
};
const LIBRARY_INTENT_TITLE: Record<LibraryIntent, string> = {
  clip: 'Add a Clip',
  'sticker-image': 'Add an Image Sticker',
  'sticker-video': 'Add a Video Sticker',
  music: 'Add Audio',
};
const LIBRARY_INTENT_EMPTY: Record<LibraryIntent, string> = {
  clip: 'Every photo and video you add is kept here, to use again in other projects.',
  'sticker-image': 'Every image you add is kept here, to use again in other projects.',
  'sticker-video': 'Every video you add is kept here, to use again in other projects.',
  music: 'All the audio you add is kept here, to use again in other projects.',
};

export default function VideoEditor() {
  const active = useAppActive();
  const { expanded } = useSettings();

  // ---- media ----
  const [currentSec, setCurrentSec] = useState(0); // OUTPUT seconds

  // ---- project ----
  // The base timeline: an ordered list of stitched clips. mediaKind / duration /
  // srcDims below are DERIVED from it, so a one-clip project == the old single source.
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [ratio, setRatio] = useState<RatioKey>('9:16');
  const [fillMode, setFillMode] = useState<FillMode>('crop');
  const [boilPool, setBoilPool] = useState<BoilPoolId>('default');
  const [normalize, setNormalize] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [sfxVolume, setSfxVolume] = useState(0.5);
  const [imageDuration, setImageDuration] = useState(6);
  /** Global colour grade over the whole composited output (per-clip grades live on each clip). */
  const [globalGrade, setGlobalGrade] = useState<ColorGrade>(NEUTRAL_GRADE);
  /** Timeline markers — labelled instants on the output clock (editing aid only). */
  const [markers, setMarkers] = useState<Marker[]>([]);

  // Drawing-pad pen (shared tool state for sketch layers).
  const [pen, setPen] = useState<Pen>({ color: '#ff4d4d', width: 0.02, smoothness: 0.8 });

  // ---- selection / editing ----
  const [selection, select] = useReducer(selectionAfter, NOTHING);
  const selectedLayerId = selection.layer;
  const selectedClipId = selection.clip;
  /** Index of the clip whose way IN is selected. */
  const selectedBoundary = selection.cut;
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | null>(null);
  /** Extra placeable ids co-selected for group move (raw; includes the primary). */
  const [groupIds, setGroupIds] = useState<string[]>([]);
  /** Marquee rect (output-normalised) while drag-selecting, else null. */
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [selectedZoomKfId, setSelectedZoomKfId] = useState<string | null>(null);
  const [selectedSpeedIdx, setSelectedSpeedIdx] = useState<number | null>(null);
  const [editingZoom, setEditingZoom] = useState(false);
  /** Live preview play/pause state (reflects the compositor's actual playback). */
  const [isPlaying, setIsPlaying] = useState(false);
  /** Find & Replace panel (Cmd/Ctrl+F) open state. */
  const [findOpen, setFindOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // ---- ui ----
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [guidesOn, setGuidesOn] = useState(true);
  const [guideSettings, setGuideSettings] = useState<GuideSettings>(DEFAULT_GUIDES);
  const [guideLines, setGuideLines] = useState<Guide[]>([]);
  /** How much of the timeline is spread across it: 1 is all of it. */
  const [timelineZoom, setTimelineZoom] = useState(1);
  /** What it was dragged to; nothing until it has been. */
  const [timelineHeight, setTimelineHeight] = useState<number | null>(null);
  /** Whether the inspector is showing. Until someone says, that is up to the CSS:
   *  it does if there is room beside everything else. */
  const [inspecting, setInspecting] = useState<boolean | null>(null);
  const [clipTab, setClipTab] = useState<ClipTab>('clip');
  const root = useRef<HTMLDivElement>(null);

  // ---- undo / redo history (stable wrappers; the engine is created below) ----
  const historyRef = useRef<HistoryApi | null>(null);
  const sealDiscrete = useCallback(() => historyRef.current?.sealDiscrete(), []);
  const undo = useCallback(() => historyRef.current?.undo(), []);
  const redo = useCallback(() => historyRef.current?.redo(), []);
  /** Layer id pending a delete confirmation, else null. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  /** Asking whether to put this video away and start another. */
  const [startingOver, setStartingOver] = useState(false);

  /** Autosave indicator: 'idle' (nothing pending), 'saving' (write in flight), 'saved'. */
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');

  // ---- export ----
  const [stage, setStage] = useState<ExportStage>('idle');
  const [progress, setProgress] = useState(0);
  const [notice, say] = useReducer(noticeAfter, { text: '', shown: false, n: 0 });
  useEffect(() => {
    if (!notice.shown) return;
    const id = setTimeout(() => say(null), 3200);
    return () => clearTimeout(id);
  }, [notice]);
  // Transient note when a banner edit was clamped to avoid a freeze/warp overlap.
  const [bannerConflict, setBannerConflict] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState('camera.mp4');
  const busy = stage !== 'idle';
  /** From starting to export until the video has been dealt with. */
  const exporting = busy || downloadUrl !== null;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const compRef = useRef<Compositor | null>(null);
  const projectRef = useRef<Project>({ clips: [], layers: [], ratio, fillMode, defaultBoilPool: boilPool, defaultNormalize: normalize, sfxEnabled, sfxVolume, imageDuration, grade: NEUTRAL_GRADE });
  /** The project MINUS hidden layers — what the compositor draws, sounds, and warps.
   *  Kept apart from `projectRef` (the full project) because editor-side reads must
   *  still see hidden layers: `setLayers(projectRef.current.layers)` call sites would
   *  otherwise delete them. See activeProject() in project/types.ts. */
  const renderRef = useRef<Project>(projectRef.current);
  const objectUrls = useRef<string[]>([]);
  /** Decoded clip media (video / image), keyed by clip srcId, kept out of the project. */
  const clipMedia = useRef<Map<string, ClipEl>>(new Map());
  /** Original source blob per clip srcId (lossless — for waveform + JSON/autosave). */
  const clipBlobs = useRef<Map<string, Blob>>(new Map());
  /** Hidden file input used to add another clip to the sequence. */
  const clipInput = useRef<HTMLInputElement>(null);
  /** Decoded sticker media (image / video), kept out of the project so layers stay plain data. */
  const stickerMedia = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  /** Original sticker source blobs per srcId (lossless — for JSON/autosave). */
  const stickerBlobs = useRef<Map<string, Blob>>(new Map());
  /** Decoded music tracks (HTMLAudioElement), kept out of the project. */
  const musicMedia = useRef<Map<string, HTMLAudioElement>>(new Map());
  /** Original music source blobs per srcId (lossless — for JSON/autosave). */
  const musicBlobs = useRef<Map<string, Blob>>(new Map());
  /** Hidden file input for adding a background-music track. */
  const musicInput = useRef<HTMLInputElement>(null);
  /** Hidden file input for loading a project JSON. */
  const projectInput = useRef<HTMLInputElement>(null);
  /** Hidden file inputs used to pick sticker media on demand. */
  const stickerImageInput = useRef<HTMLInputElement>(null);
  const stickerVideoInput = useRef<HTMLInputElement>(null);
  /** The sticker being cropped (double-clicked), or the clip, if either is. */
  const croppingId = selection.crop ? selectedLayerId : null;
  const cropClipId = selection.crop ? selectedClipId : null;
  /** Size/rotation reference captured when a text-layer transform grab starts. */
  const textGrab = useRef<{ id: string; sizeScale: number; w: number } | null>(null);
  /** Group-move gesture: ids + each layer's origin (x,y) captured at grab. */
  const groupDrag = useRef<{ startN: { x: number; y: number }; items: { id: string; x: number; y: number }[] } | null>(null);
  /** Marquee gesture origin (normalised), else null. */
  const marqueeStart = useRef<{ x: number; y: number } | null>(null);
  const editingRef = useRef(false);

  const project: Project = useMemo(
    () => ({ clips, layers, ratio, fillMode, defaultBoilPool: boilPool, defaultNormalize: normalize, sfxEnabled, sfxVolume, imageDuration, grade: globalGrade, markers }),
    [clips, layers, ratio, fillMode, boilPool, normalize, sfxEnabled, sfxVolume, imageDuration, globalGrade, markers],
  );
  /** Memoised so its identity is stable per edit — the compositor caches its
   *  compiled warp against it. */
  const renderProject = useMemo(() => activeProject(project), [project]);

  // ---- media facts DERIVED from the clip sequence ----
  // 'video' if any clip is video, else 'image', else null (nothing loaded).
  const mediaKind: MediaKind = useMemo(
    () => (clips.length === 0 ? null : clips.some((c) => c.kind === 'video') ? 'video' : 'image'),
    [clips],
  );
  // Base-sequence duration (sum of trimmed clip lengths) — the old single "clip seconds".
  const duration = useMemo(() => baseDuration(clips), [clips]);
  // Output sizing reference = the first clip that HAS native dimensions, so a
  // project opening on a blank clip still sizes off its real footage.
  const srcDims = useMemo(() => {
    const c = sizingClip(clips);
    return c ? { w: c.w, h: c.h } : { w: 0, h: 0 };
  }, [clips]);

  // The output frame size, derived once. Memoised because it feeds the placeable-box
  // measurement below, which re-measures every text layer against an offscreen
  // canvas — a fresh object each render would redo that work on every keystroke.
  // With no clip loaded we still size a nominal 1080×1920 source through the ratio.
  const out = useMemo(
    () => (srcDims.w > 0 ? outputSizeFor(ratio, srcDims.w, srcDims.h) : outputSizeFor(ratio, 1080, 1920)),
    [ratio, srcDims.w, srcDims.h],
  );

  const zoom = zoomLayer(project);
  const timeMachine = timeMachineLayer(project);
  const selectedLayer = layers.find((l) => l.id === selectedLayerId) ?? null;

  // Output (paint bottom→top) + a display order for the list/timeline (front first).
  // Zoom + Time Machine are base tracks — they sit at the bottom of the stack.
  const displayLayers = useMemo(() => {
    const overlays = overlayLayers(project).slice().reverse(); // front first
    const music = project.layers.filter((l) => l.kind === 'music'); // audio-only rows
    const bases = project.layers.filter((l) => l.kind === 'zoom' || l.kind === 'timemachine');
    return [...overlays, ...music, ...bases];
  }, [project]);

  // Output→source time-warp (video only). Drives the timeline length AND where
  // each clip boundary lands on the OUTPUT axis (for the clip lane + snapping).
  // Compiled from the RENDER project so hiding a banner or the Time Machine drops
  // its distortion from the timeline exactly as it drops from the output.
  const warp = useMemo(
    () => (mediaKind === 'video' ? compileWarp(renderProject, duration, true) : null),
    [renderProject, mediaKind, duration],
  );

  // Timeline / output duration (seconds). For video this is the warped output
  // length (speed track + banner freeze can stretch or shrink it).
  const timelineDuration = useMemo(() => {
    if (mediaKind === 'video' && warp) return Math.max(0.1, warp.totalOutput);
    // Stills: measured over ALL layers, hidden included, so a hidden layer's row
    // stays on-screen and reachable for editing / un-hiding.
    const ends = layers.map((l) => layerSpan(l).end);
    return Math.max(3, duration, ...ends);
  }, [warp, mediaKind, duration, layers]);

  // Base clips as OUTPUT-time extents (warped) for the timeline clip lane. Clips
  // may overlap, so these come from the shared layout rather than a running sum.
  const clipExtents = useMemo<ClipExtent[]>(() => {
    const at = (base: number) => (warp ? warp.outputAt(base) : base);
    return layoutClips(clips).map((p) => {
      const window = windowAt(clips, p.index);
      return {
        id: p.clip.id,
        srcId: p.clip.srcId,
        name: p.clip.name,
        kind: p.clip.kind,
        inSec: p.clip.in,
        outSec: p.clip.out,
        start: at(p.start),
        end: at(p.end),
        z: clipZ(p.clip, p.index),
        speed: clipSpeed(p.clip),
        muted: p.clip.muted === true,
        cut: isSequenceEdge(clips, p.index)
          ? {
              kind: transitionAt(clips, p.index).kind,
              from: at(window?.start ?? p.start),
              to: at(window?.end ?? p.start),
            }
          : null,
      };
    });
  }, [clips, warp]);

  // Unique clip-boundary times (OUTPUT seconds) for temporal snapping.
  const clipEdges = useMemo(() => {
    const set = new Set<number>();
    for (const e of clipExtents) {
      set.add(+e.start.toFixed(4));
      set.add(+e.end.toFixed(4));
    }
    return [...set].sort((a, b) => a - b);
  }, [clipExtents]);

  const getClipBlob = useCallback((srcId: string) => clipBlobs.current.get(srcId), []);
  const getMusicBlob = useCallback((srcId: string) => musicBlobs.current.get(srcId), []);

  // Preload fonts up front so switching pools / drawing never falls back.
  useEffect(() => {
    preloadAllFontPools().then(() => compRef.current?.renderStatic());
  }, []);

  // Keep the compositor's project source current + redraw on edits.
  useEffect(() => {
    projectRef.current = project;
    renderRef.current = renderProject;
    const c = compRef.current;
    if (!c) return;
    if (editingRef.current) c.redrawEditZoom();
    else c.renderStatic();
  }, [project, renderProject]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const c = new Compositor(
      canvasRef.current,
      () => renderRef.current,
      (srcId) => clipMedia.current.get(srcId),
      (sec) => setCurrentSec(sec),
      (srcId) => stickerMedia.current.get(srcId),
      (srcId) => musicMedia.current.get(srcId),
    );
    compRef.current = c;
    return () => {
      c.destroy();
      compRef.current = null;
    };
  }, []);

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  /** Ask to delete a layer. Locked layers refuse — deletion is the one destructive
   *  edit a lock must stop, so it is checked before the dialog even opens. */
  const requestDelete = useCallback((id: string) => {
    if (projectRef.current.layers.find((l) => l.id === id)?.locked) {
      say('It’s locked. Unlock it to delete it.');
      return;
    }
    setConfirmDeleteId(id);
  }, []);

  const setEditingZoomBoth = (v: boolean) => {
    editingRef.current = v;
    setEditingZoom(v);
  };
  const clearZoomEdit = useCallback(() => {
    setEditingZoomBoth(false);
    setSelectedZoomKfId(null);
    compRef.current?.exitEdit();
  }, []);

  /** Nothing selected, and nothing half done to it either. */
  const deselect = useCallback(() => {
    select(NOTHING);
    setSelectedAttachmentId(null);
    setSelectedSpeedIdx(null);
    setGroupIds([]);
    if (editingRef.current) clearZoomEdit();
  }, [clearZoomEdit]);

  // ---- cross-project asset library ----
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  /** Which insertion intent the library browser is open for, or null when closed. */
  const [libraryOpen, setLibraryOpen] = useState<LibraryIntent | null>(null);

  /** Whether keys are for the editor: it is in front, and nothing is over it. */
  const listening =
    active && !exporting && !libraryOpen && !helpOpen && !confirmDeleteId && !startingOver;

  // ---- keyboard: undo / redo, delete, and the ways into other panels ----
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      const editable = isEditableTarget(e);
      const mod = hasMod(e);

      // Out of cropping first, and then out of having anything selected.
      if (e.key === 'Escape') {
        if (editable) return;
        e.preventDefault();
        if (selection.crop) select({ crop: false });
        else deselect();
        return;
      }

      // Cmd/Ctrl+F opens Find & Replace (caption text). Suppressed inside text
      // fields so the browser's native in-field find is left untouched.
      if (mod && (e.key === 'f' || e.key === 'F')) {
        if (editable || projectRef.current.clips.length === 0) return;
        e.preventDefault();
        setFindOpen(true);
        return;
      }
      // '/' opens the keyboard-shortcuts reference.
      if (e.key === '/' && !mod && !editable) {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }

      if (mod && (e.key === 'z' || e.key === 'Z')) {
        if (editable) return; // let native text-undo win inside form fields
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && (e.key === 'y' || e.key === 'Y')) {
        if (editable) return;
        e.preventDefault();
        redo();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening, undo, redo, selection.crop, deselect]);

  // ---- undo / redo engine (whole-project snapshots) ----
  const snapshot: EditorSnapshot = useMemo(
    () => ({ clips, layers, ratio, fillMode, boilPool, normalize, sfxEnabled, sfxVolume, imageDuration, globalGrade, markers, pen }),
    [clips, layers, ratio, fillMode, boilPool, normalize, sfxEnabled, sfxVolume, imageDuration, globalGrade, markers, pen],
  );
  const restoreSnapshot = useCallback((s: EditorSnapshot) => {
    setClips(s.clips);
    setLayers(s.layers);
    setRatio(s.ratio);
    setFillMode(s.fillMode);
    setBoilPool(s.boilPool);
    setNormalize(s.normalize);
    setSfxEnabled(s.sfxEnabled);
    setSfxVolume(s.sfxVolume);
    setImageDuration(s.imageDuration);
    setGlobalGrade(s.globalGrade);
    setMarkers(s.markers);
    setPen(s.pen);
    // Reset transient editing state and clamp selection to layers that survive.
    editingRef.current = false;
    setEditingZoom(false);
    setSelectedZoomKfId(null);
    setSelectedSpeedIdx(null);
    compRef.current?.exitEdit();
    setSelectedAttachmentId(null);
    setGroupIds((g) => g.filter((id) => s.layers.some((l) => l.id === id)));
    setSelectedMarkerId((cur) => (cur && s.markers.some((m) => m.id === cur) ? cur : null));
    select((now) => ({
      layer: s.layers.some((l) => l.id === now.layer) ? now.layer : null,
      clip: s.clips.some((c) => c.id === now.clip) ? now.clip : null,
      cut: now.cut !== null && now.cut < s.clips.length ? now.cut : null,
    }));
  }, []);
  const snapshotEqual = useCallback(
    (a: EditorSnapshot, b: EditorSnapshot) =>
      a.clips === b.clips &&
      a.layers === b.layers &&
      a.ratio === b.ratio &&
      a.fillMode === b.fillMode &&
      a.boilPool === b.boilPool &&
      a.normalize === b.normalize &&
      a.sfxEnabled === b.sfxEnabled &&
      a.sfxVolume === b.sfxVolume &&
      a.imageDuration === b.imageDuration &&
      a.globalGrade === b.globalGrade &&
      a.markers === b.markers &&
      a.pen === b.pen,
    [],
  );
  const history = useHistory<EditorSnapshot>({ live: snapshot, restore: restoreSnapshot, equal: snapshotEqual });
  // Published after commit rather than during render: the stable undo/redo/seal
  // wrappers above read this ref, and every caller is an event handler or effect,
  // which always runs after the effect below has published the current engine.
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const refreshLibrary = useCallback(async () => {
    try {
      setLibrary(await listLibrary());
    } catch {
      /* IndexedDB unavailable — the library is simply empty this session. */
    }
  }, []);

  // Load the saved library once on mount (survives project switches + Clear).
  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  /** Auto-save a NEW upload to the library (deduped by content hash). Never runs
   *  for a library INSERT — those already exist in the library. */
  const saveUploadToLibrary = useCallback(
    async (blob: Blob, name: string, media: LibraryMedia) => {
      try {
        const hash = await hashBlob(blob);
        if (await libraryEntryByHash(hash)) return; // same file already saved — reuse it
        const thumb = await makeThumb(media, blob);
        await addToLibrary({
          id: freshId('lib'),
          name: name || 'Asset',
          media,
          type: blob.type || 'application/octet-stream',
          blob,
          thumb,
          hash,
          addedAt: Date.now(),
        });
        await refreshLibrary();
      } catch {
        /* storage full / unavailable — non-fatal; the upload itself still works. */
      }
    },
    [refreshLibrary],
  );

  // ---- media load (append a clip to the base sequence) ----
  // Decode a clip source (video / image) from a blob and append it to the base
  // sequence, under a FRESH srcId. No library side effects — reused both by a new
  // upload (onFile) and by inserting a copy from the asset library.
  const ingestClipBlob = useCallback(
    async (blob: Blob, name: string): Promise<void> => {
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      setDownloadUrl(null);
      setStage('idle');
      setProgress(0);

      const append = (clip: VideoClip) => {
        sealDiscrete();
        setClips((cs) => [...cs, clip]);
      };

      if (blob.type.startsWith('video')) {
        const video = document.createElement('video');
        video.src = url;
        video.playsInline = true;
        video.preload = 'auto';
        video.crossOrigin = 'anonymous';
        // Paint the opening frame as soon as it decodes (metadata alone isn't enough).
        video.addEventListener('loadeddata', () => compRef.current?.renderStatic(), { once: true });
        await new Promise((resolve, reject) => {
          video.onloadedmetadata = resolve;
          video.onerror = reject;
        });
        const srcId = freshId('clipsrc');
        clipMedia.current.set(srcId, video);
        clipBlobs.current.set(srcId, blob);
        append(
          createClip({
            srcId,
            kind: 'video',
            name,
            srcDuration: await lengthOf(video),
            w: video.videoWidth,
            h: video.videoHeight,
          }),
        );
      } else {
        const image = new Image();
        image.src = url;
        await image.decode();
        const srcId = freshId('clipsrc');
        clipMedia.current.set(srcId, image);
        clipBlobs.current.set(srcId, blob);
        append(
          createClip(
            { srcId, kind: 'image', name, srcDuration: 0, w: image.naturalWidth, h: image.naturalHeight },
            { out: imageDuration },
          ),
        );
      }
    },
    [imageDuration, sealDiscrete],
  );

  /** One after another, so that they go in in the order they were given. */
  const onFiles = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const name = file.name.replace(/\.[^./\\]+$/, '') || 'Clip';
        try {
          await ingestClipBlob(file, name);
          void saveUploadToLibrary(file, name, file.type.startsWith('video') ? 'video' : 'image');
        } catch {
          say(`“${file.name}” is in a format this browser can’t open.`);
        }
      }
    },
    [ingestClipBlob, saveUploadToLibrary],
  );

  // ---- J/K/L shuttle transport state (declared early so play/pause/seek can
  //      halt it; the transport logic itself lives after the playback block) ----
  const shuttleRAF = useRef<number | null>(null);
  const transportRate = useRef(0); // 0 paused; >0 fwd; <0 back; |rate| = speed
  const stopShuttleLoop = useCallback(() => {
    if (shuttleRAF.current !== null) {
      cancelAnimationFrame(shuttleRAF.current);
      shuttleRAF.current = null;
    }
    transportRate.current = 0;
  }, []);

  // ---- seeking ----
  const seekTo = useCallback((sec: number) => {
    stopShuttleLoop();
    compRef.current?.scrubTo(sec); // scrubbing stops the preview loop
    setCurrentSec(sec);
    setIsPlaying(false);
  }, [stopShuttleLoop]);

  // Re-sync the compositor whenever a clip is added/removed: resize the canvas to
  // the first clip + paint. On the very first clip, land on the opening frame.
  const clipCountRef = useRef(0);
  useEffect(() => {
    const c = compRef.current;
    if (!c) return;
    if (clips.length !== clipCountRef.current) {
      const wasEmpty = clipCountRef.current === 0;
      clipCountRef.current = clips.length;
      c.attach();
      if (wasEmpty && clips.length > 0) seekTo(0);
    }
  }, [clips, seekTo]);

  // ---- clip sequence management ----
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

  /** Base-sequence start time of each clip (for scrubbing to a clip's head). */
  const clipStarts = useMemo(() => layoutClips(clips).map((p) => p.start), [clips]);

  /** Clip ids in paint order, bottom-first — the stacking order the panel edits. */
  const clipZOrder = useMemo(
    () =>
      clips
        .map((c, i) => ({ id: c.id, i, z: clipZ(c, i) }))
        .sort((a, b) => a.z - b.z || a.i - b.i)
        .map((o) => o.id),
    [clips],
  );

  const selectClip = useCallback(
    (id: string) => {
      select({ clip: id });
      setSelectedAttachmentId(null);
      if (editingRef.current) clearZoomEdit();
      // Go to it, unless it is already what is showing: the playhead may have been
      // put just where it is to split this very clip.
      const at = clipExtents.find((c) => c.id === id);
      if (at && (currentSec < at.start || currentSec >= at.end)) seekTo(at.start + 0.001);
    },
    [clipExtents, currentSec, seekTo, clearZoomEdit],
  );

  const selectCut = useCallback(
    (index: number) => {
      select({ cut: index });
      setSelectedAttachmentId(null);
      if (editingRef.current) clearZoomEdit();
      // To the middle of it, which is where there is the most of it to see.
      const at = clipExtents[index];
      if (at) seekTo(at.start);
    },
    [clipExtents, seekTo, clearZoomEdit],
  );

  const reorderClip = useCallback(
    (from: number, to: number) => {
      setClips((cs) => {
        if (from < 0 || from >= cs.length || to < 0 || to >= cs.length || from === to) return cs;
        sealDiscrete();
        const next = cs.slice();
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
    },
    [sealDiscrete],
  );

  const removeClip = useCallback(
    (id: string) => {
      sealDiscrete();
      setClips((cs) => {
        const gone = cs.find((c) => c.id === id);
        if (gone) forgetWaveform(gone.srcId);
        return cs.filter((c) => c.id !== id);
      });
      select((now) => (now.clip === id ? NOTHING : {}));
    },
    [sealDiscrete],
  );

  /** Trim a clip's in/out (SOURCE seconds), clamped to the media + min length. One
   *  that is frozen has a `hold` to change instead. */
  const trimClip = useCallback((id: string, patch: { in?: number; out?: number; hold?: number }) => {
    setClips((cs) =>
      cs.map((c) => {
        if (c.id !== id) return c;
        if (patch.hold !== undefined) return { ...c, hold: clampHold(patch.hold) };
        const still = isStill(c);
        const max = still ? IMAGE_CLIP_MAX : c.srcDuration;
        let inP = still ? 0 : patch.in ?? c.in; // a still has no in-point
        let outP = patch.out ?? c.out;
        inP = Math.max(0, Math.min(inP, max - MIN_CLIP_LEN));
        outP = Math.max(inP + MIN_CLIP_LEN, Math.min(outP, max));
        // One with a place of its own has its START moved by this, not its end.
        const moved = c.baseStart !== undefined && !isFrozen(c) ? (inP - c.in) / clipSpeed(c) : 0;
        return {
          ...c,
          in: inP,
          out: outP,
          ...(moved && { baseStart: Math.max(0, (c.baseStart ?? 0) + moved) }),
        };
      }),
    );
  }, []);

  /** Patch a clip (volume curve / mute / placement). `discrete` seals its own undo entry. */
  const editClip = useCallback(
    (id: string, patch: Partial<VideoClip>, discrete = false) => {
      if (discrete) sealDiscrete();
      setClips((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    },
    [sealDiscrete],
  );

  // ---- clip placement (transform + crop) ----
  //
  // A clip stores no transform/crop until it is actually placed, which is what
  // keeps existing projects untouched. The first placing edit therefore SEEDS both
  // from the clip's current on-screen appearance (fillPlacement), so grabbing the
  // widget never makes the picture jump: crop-to-fill hands over its cover crop,
  // fit / blur hand over their letterboxed box. Every edit flows through editClip,
  // so the shared snapshot history covers it like any other clip property.

  /** The clip's placement as it renders right now — its transform box + crop. */
  const placementOf = useCallback(
    (clip: VideoClip): { transform: Transform; crop: CropRect } => {
      const seed = fillPlacement(out, clip.w, clip.h, fillMode);
      return {
        transform: clip.transform ?? { ...seed.box, rotation: 0 },
        crop: clip.crop ?? seed.crop,
      };
    },
    [out, fillMode],
  );

  /**
   * Whether the USER has cropped this clip — as opposed to merely carrying the
   * crop that was seeded from the fill mode when it was first placed. Only a real
   * crop arms the double-click un-crop shortcut, otherwise simply moving a
   * crop-to-fill clip would make the next double-click un-crop instead of crop.
   */
  const hasUserCrop = useCallback(
    (clip: VideoClip): boolean => {
      if (!clip.crop || isFullCrop(clip)) return false;
      const seed = fillPlacement(out, clip.w, clip.h, fillMode).crop;
      const same = (a: number, b: number) => Math.abs(a - b) < 1e-3;
      return !(
        same(clip.crop.x, seed.x) &&
        same(clip.crop.y, seed.y) &&
        same(clip.crop.w, seed.w) &&
        same(clip.crop.h, seed.h)
      );
    },
    [out, fillMode],
  );

  /** Commit a TransformBox change to a clip, seeding its crop on the first edit. */
  const onClipTransform = useCallback(
    (clip: VideoClip, t: Transform) => {
      editClip(clip.id, { transform: t, crop: placementOf(clip).crop });
    },
    [editClip, placementOf],
  );

  /** Commit a crop-editor change: the new crop plus the box it implies. */
  const onClipCrop = useCallback(
    (clip: VideoClip, patch: { crop: CropRect; x: number; y: number; w: number; h: number }) => {
      const cur = placementOf(clip).transform;
      editClip(clip.id, {
        crop: patch.crop,
        transform: { x: patch.x, y: patch.y, w: patch.w, h: patch.h, rotation: cur.rotation },
      });
    },
    [editClip, placementOf],
  );

  /**
   * Reset a clip's crop to its full, uncropped source — the one-click "undo the
   * crop" a second double-click performs. The box grows back to where the whole
   * source sits at the crop's current scale (the inverse of the crop editor's own
   * maths), so the visible part of the picture doesn't move.
   */
  const uncropClip = useCallback(
    (clip: VideoClip) => {
      const { transform: t, crop } = placementOf(clip);
      const fullW = t.w / Math.max(1e-4, crop.w);
      const fullH = t.h / Math.max(1e-4, crop.h);
      editClip(
        clip.id,
        {
          crop: { ...FULL_CLIP_CROP },
          transform: { x: t.x - crop.x * fullW, y: t.y - crop.y * fullH, w: fullW, h: fullH, rotation: t.rotation },
        },
        true,
      );
    },
    [editClip, placementOf],
  );

  /** Restore a clip to the untouched full-frame default (no transform, no crop). */
  const resetClipPlacement = useCallback(
    (id: string) => {
      select({ crop: false });
      editClip(id, { transform: undefined, crop: undefined }, true);
    },
    [editClip],
  );

  /**
   * Move a clip along the base clock, pinning it with an explicit `baseStart`.
   * Once ANY clip is pinned the whole sequence is pinned, so the clips that used
   * to follow implicitly don't slide out from under the one being dragged.
   */
  const moveClipTo = useCallback((id: string, baseStart: number) => {
    setClips((cs) => {
      const lay = layoutClips(cs);
      return cs.map((c, i) => ({ ...c, baseStart: c.id === id ? Math.max(0, baseStart) : lay[i].start }));
    });
  }, []);

  /**
   * Drop every pin, restoring the strict back-to-back sequence. Pinned clips keep
   * their own times through a reorder (that is the point of pinning them), so this
   * is the way back to a plain sequential layout — and the way to make reordering
   * move clips in time again.
   */
  const reflowClips = useCallback(() => {
    sealDiscrete();
    setClips((cs) => cs.map((c) => ({ ...c, baseStart: undefined })));
  }, [sealDiscrete]);

  /** Timeline drag: the lane works in OUTPUT seconds, the pin lives in BASE time. */
  const moveClipToOutput = useCallback(
    (id: string, outputStart: number) => {
      moveClipTo(id, warp ? warp.sourceAt(outputStart) : outputStart);
    },
    [moveClipTo, warp],
  );

  /** Swap a clip's z with its neighbour in paint order (the layer list's pattern). */
  const moveClipZ = useCallback(
    (id: string, dir: -1 | 1) => {
      sealDiscrete();
      setClips((cs) => {
        const order = cs
          .map((c, i) => ({ id: c.id, i, z: clipZ(c, i) }))
          .sort((a, b) => a.z - b.z || a.i - b.i);
        const at = order.findIndex((o) => o.id === id);
        const to = at + dir;
        if (at < 0 || to < 0 || to >= order.length) return cs;
        const a = order[at];
        const b = order[to];
        return cs.map((c, i) => (c.id === a.id ? { ...c, z: b.z } : c.id === b.id ? { ...c, z: a.z } : { ...c, z: clipZ(c, i) }));
      });
    },
    [sealDiscrete],
  );

  // ---- clip-boundary transitions ----
  //
  // A transition lives on the INCOMING clip (`transitionIn`), so boundary index
  // i means "the boundary entering clip i". Editing one is an ordinary clip
  // patch, which puts it under the same snapshot history as every other edit.

  /** Set the whole transition at a boundary. `discrete` seals its own undo entry. */
  const setTransition = useCallback(
    (index: number, tr: Transition, discrete = false) => {
      if (discrete) sealDiscrete();
      setClips((cs) => {
        if (index <= 0 || index >= cs.length) return cs;
        const next = { ...tr, duration: clampTransitionDur(cs, index, tr.duration) };
        return cs.map((c, i) => (i === index ? { ...c, transitionIn: next.kind === 'cut' ? undefined : next } : c));
      });
    },
    [sealDiscrete],
  );

  /** Duration-only edit (dragging the cut) — streamed, so the history coalesces it. */
  const setTransitionDur = useCallback(
    (index: number, dur: number) => {
      setClips((cs) => {
        if (index <= 0 || index >= cs.length) return cs;
        const cur = transitionAt(cs, index);
        // Dragging a boundary that is still a plain Cut turns it into the default
        // crossfade — the quickest way to get a transition onto a boundary.
        const kind = cur.kind === 'cut' ? 'crossfade' : cur.kind;
        const tr: Transition = { ...cur, kind, duration: clampTransitionDur(cs, index, dur) };
        return cs.map((c, i) => (i === index ? { ...c, transitionIn: tr } : c));
      });
    },
    [],
  );

  const randomizeTransitions = useCallback(() => {
    sealDiscrete();
    setClips((cs) => (cs.length > 1 ? randomizeAllTransitions(cs) : cs));
  }, [sealDiscrete]);

  /**
   * Append a BLANK clip — a stretch of blank screen with no media at all. It is
   * the timeline's gap / hold primitive: pad the end, hold on black between two
   * shots, or (because it takes part in boundary transitions like any other plain
   * clip) fade to black by putting a crossfade on its edge.
   */
  const addBlankClip = useCallback(() => {
    sealDiscrete();
    const clip = createBlankClip(BLANK_CLIP_LEN);
    setClips((cs) => [...cs, clip]);
    select({ clip: clip.id });
  }, [sealDiscrete]);

  // ---- clip duplicate / copy / paste ----
  //
  // A clip resolves its decoded media by srcId (clipMedia). Two clips must NOT
  // share a srcId: the compositor steers/pre-rolls each clip's <video> element by
  // srcId, so a shared element would fight itself when the copy sits next to the
  // original. So a copy gets its OWN fresh element (same blob, new srcId) and a
  // deep-cloned settings object (grade/volume independent of the source).
  const clipClipboard = useRef<VideoClip | null>(null);

  const cloneClipWithMedia = useCallback(
    (src: VideoClip): VideoClip | null => {
      // A blank clip has no media to clone — it copies as plain data.
      if (isBlank(src)) return { ...structuredClone(src), id: freshId('clip') };
      const blob = clipBlobs.current.get(src.srcId);
      if (!blob) return null;
      const newSrcId = freshId('clipsrc');
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      if (src.kind === 'video') {
        const v = document.createElement('video');
        v.src = url;
        v.playsInline = true;
        v.preload = 'auto';
        v.crossOrigin = 'anonymous';
        v.addEventListener('loadeddata', () => compRef.current?.renderStatic(), { once: true });
        clipMedia.current.set(newSrcId, v);
      } else {
        const img = new Image();
        img.onload = () => compRef.current?.renderStatic();
        img.src = url;
        clipMedia.current.set(newSrcId, img);
      }
      clipBlobs.current.set(newSrcId, blob);
      return { ...structuredClone(src), id: freshId('clip'), srcId: newSrcId };
    },
    [],
  );

  /** Insert a copy of `src` right after `afterId` (or at the end), and select it. */
  const insertClipCopy = useCallback(
    (src: VideoClip, afterId: string | null) => {
      const clone = cloneClipWithMedia(src);
      if (!clone) {
        say('The original of that clip is no longer here to copy.');
        return;
      }
      sealDiscrete();
      setClips((cs) => {
        const j = afterId ? cs.findIndex((c) => c.id === afterId) : -1;
        const next = cs.slice();
        next.splice(j < 0 ? cs.length : j + 1, 0, clone);
        return next;
      });
      select({ clip: clone.id });
    },
    [cloneClipWithMedia, sealDiscrete],
  );

  const duplicateClip = useCallback(
    (id: string) => {
      const src = clips.find((c) => c.id === id);
      if (src) insertClipCopy(src, id);
    },
    [clips, insertClipCopy],
  );

  const copyClip = useCallback(
    (id: string) => {
      const c = clips.find((x) => x.id === id);
      if (!c) return;
      clipClipboard.current = c;
      say('Copied');
    },
    [clips],
  );

  const pasteClip = useCallback(() => {
    if (clipClipboard.current) insertClipCopy(clipClipboard.current, selectedClipId);
  }, [insertClipCopy, selectedClipId]);

  /**
   * Razor: split the clip under the playhead into two independent clips at the
   * cursor. The clip-local cut offset comes from the compositor's warp so it
   * lands on the visible frame; the volume curve is redistributed by splitClip
   * (before → clip 1, after → clip 2 rebased). One undo entry via sealDiscrete.
   */
  const splitAtPlayhead = useCallback(() => {
    const comp = compRef.current;
    if (!comp) return;
    const info = comp.splitHitAt(comp.currentTimeSec());
    if (!info) return;
    const idx = clips.findIndex((c) => c.id === info.clipId);
    if (idx < 0) return;
    const parts = splitClip(clips[idx], info.local);
    if (!parts) {
      say('Move the playhead further into the clip to split it.');
      return;
    }
    sealDiscrete();
    setClips((cs) => {
      const j = cs.findIndex((c) => c.id === info.clipId);
      if (j < 0) return cs;
      const next = cs.slice();
      next.splice(j, 1, parts[0], parts[1]);
      return next;
    });
    // Select the trailing half so the fresh cut is the visible selection.
    select({ clip: parts[1].id });
  }, [clips, sealDiscrete]);

  const midOfCaption = useCallback((el: CaptionEl): number => {
    if (el.kind === 'boil') return (el.start + el.end) / 2;
    return el.start + el.typingDur + Math.min(0.3, el.holdDur / 2);
  }, []);

  // A moment mid-hold so the preview shows the banner locked without the flash.
  const bannerPreviewTime = useCallback((b: BannerLayer): number => b.freeze + Math.min(0.5, b.hold * 0.5), []);

  // ---- add layers ----
  const staggerStart = useCallback(() => {
    const total = mediaKind === 'video' ? timelineDuration : Math.max(timelineDuration, 4);
    const prevEnd = layers.reduce((m, l) => Math.max(m, layerSpan(l).end), 0);
    return Math.min(prevEnd, Math.max(0, total - 0.5));
  }, [layers, mediaKind, timelineDuration]);

  const addLayer = useCallback(
    (kind: AddKind) => {
      if (!mediaKind) return;
      // Stickers / music need media first — open the asset-library browser, which
      // offers "Upload new" alongside previously-used assets to reuse.
      if (kind === 'sticker-image') {
        setLibraryOpen('sticker-image');
        return;
      }
      if (kind === 'sticker-video') {
        setLibraryOpen('sticker-video');
        return;
      }
      if (kind === 'music') {
        setLibraryOpen('music');
        return;
      }
      // Zoom / Time Machine are single-track: a repeat "+" edits the EXISTING
      // track, so a lock on it has to refuse here as well as on its row.
      if (kind === 'zoom' || kind === 'timemachine') {
        const track = kind === 'zoom' ? zoomLayer(projectRef.current) : timeMachineLayer(projectRef.current);
        if (track?.locked) {
          say(`${track.name} is locked. Unlock it to add to it.`);
          return;
        }
      }
      sealDiscrete();
      const z = nextZ(projectRef.current);
      const outAR = out.w / out.h;

      if (kind === 'banner') {
        // Multi-instance: every "+" adds an independent banner. Default its freeze
        // to a clear spot after the last existing banner/Time Machine window so it
        // never conflicts (their freeze+hold windows must stay disjoint).
        const blocked = bannerBlockedSpans(projectRef.current);
        const lastEnd = blocked.reduce((m, s) => Math.max(m, s.end === Infinity ? m : s.end), 0);
        const wantFreeze =
          blocked.length > 0
            ? lastEnd + 0.1
            : mediaKind === 'video'
              ? Math.min(duration * 0.33, Math.max(0, duration - 0.2))
              : 1.5;
        const base = createBannerLayer(z);
        const cap = mediaKind === 'video' ? timelineDuration : Math.max(timelineDuration, 6);
        const fit = fitBannerFreeze(wantFreeze, base.hold, blocked, cap);
        const layer = createBannerLayer(z, { freeze: fit.freeze });
        setLayers((ls) => [...ls, layer]);
        clearZoomEdit();
        select({ layer: layer.id });
        setSelectedAttachmentId(null);
        setBannerConflict(null);
        seekTo(bannerPreviewTime(layer));
        return;
      }
      if (kind === 'zoom') {
        // Zoom is a single crop track, made by the first "+". Every "+" then puts a
        // keyframe on it at the playhead, ready to be told what to zoom in on.
        const track = zoomLayer(projectRef.current) ?? createZoomLayer(z);
        const total = mediaKind === 'video' ? timelineDuration : Math.max(timelineDuration, 6);
        const start = Math.max(0, Math.min(currentSec, Math.max(0, total - 0.5)));
        const kf = createZoom({ start, duration: 1, rect: defaultZoomRect(srcDims.w, srcDims.h, ratio) });
        const next = { ...track, keyframes: [...track.keyframes, kf] };
        setLayers((ls) =>
          ls.some((l) => l.id === track.id) ? ls.map((l) => (l.id === track.id ? next : l)) : [...ls, next],
        );
        select({ layer: track.id });
        setSelectedAttachmentId(null);
        setSelectedZoomKfId(kf.id);
        setEditingZoomBoth(true);
        const landing = Math.min(start + kf.duration, total);
        compRef.current?.editZoomAt(landing);
        setCurrentSec(landing);
        return;
      }
      if (kind === 'timemachine') {
        // Video-only (a still image has no playback speed to warp). One authoritative
        // speed curve: first "+" creates it; a later "+" drops another point on the
        // SAME curve at the playhead (keeping the curve shape — drag it afterwards).
        if (mediaKind !== 'video') return;
        const existingTm = timeMachineLayer(projectRef.current);
        if (existingTm) {
          const t = Math.max(0, Math.min(currentSec, timelineDuration));
          const speed = clampSpeed(speedAt(t, existingTm.points));
          setLayers((ls) => ls.map((l) => (l.id === existingTm.id && l.kind === 'timemachine' ? { ...l, points: [...l.points, { t, speed }] } : l)));
          clearZoomEdit();
          select({ layer: existingTm.id });
          setSelectedAttachmentId(null);
          setSelectedSpeedIdx(existingTm.points.length);
          seekTo(t);
          return;
        }
        const layer = createTimeMachineLayer(z);
        setLayers((ls) => [...ls, layer]);
        clearZoomEdit();
        select({ layer: layer.id });
        setSelectedAttachmentId(null);
        setSelectedSpeedIdx(null);
        return;
      }
      if (kind === 'sketch') {
        // Empty sketch, placed full-frame; draw strokes in the panel, then place it.
        const layer = createSketchLayer(z, outAR, {});
        layer.el.start = staggerStart();
        setLayers((ls) => [...ls, layer]);
        clearZoomEdit();
        select({ layer: layer.id });
        setSelectedAttachmentId(null);
        seekTo(layer.el.start + Math.min(0.3, layer.el.freezeDur / 2));
        return;
      }
      if (kind === 'highlighter') {
        const layer = createHighlighterLayer(z);
        layer.el.start = staggerStart();
        setLayers((ls) => [...ls, layer]);
        clearZoomEdit();
        select({ layer: layer.id });
        setSelectedAttachmentId(null);
        seekTo(layer.el.start + Math.min(0.5, layer.el.duration / 2));
        return;
      }
      if (kind === 'dramatic-normal' || kind === 'dramatic-inverse' || kind === 'dramatic-reflection') {
        const mode: WordMode =
          kind === 'dramatic-inverse' ? 'inverse' : kind === 'dramatic-reflection' ? 'reflection' : 'normal';
        // Words never overlap in time — drop the new one into the first free gap.
        const gap = findDramaticGap(dramaticSpans(projectRef.current.layers), timelineDuration, 2);
        if (!gap) {
          say('There’s no room for another word. Shorten one, or remove it.');
          return;
        }
        const word = createDramaticWord({ mode, start: gap.start, duration: gap.duration });
        const layer = createDramaticLayer(z, mode, word);
        setLayers((ls) => [...ls, layer]);
        clearZoomEdit();
        select({ layer: layer.id });
        setSelectedAttachmentId(null);
        seekTo(word.start + Math.min(0.5, word.duration / 2));
        return;
      }
      // caption / typewriter
      const start = staggerStart();
      const layer = createCaptionLayer(kind === 'boil' ? 'boil' : 'typewriter', z);
      layer.el.start = start;
      layer.el.x = 0.5;
      layer.el.y = 0.72;
      if (layer.el.kind === 'boil') {
        layer.el.end = start + 2;
        // Seed the new caption's own pool/normalize from the project defaults.
        layer.el.pool = boilPool;
        layer.el.normalize = normalize;
      }
      setLayers((ls) => [...ls, layer]);
      clearZoomEdit();
      select({ layer: layer.id });
      setSelectedAttachmentId(null);
      seekTo(midOfCaption(layer.el));
    },
    [mediaKind, duration, out, timelineDuration, currentSec, staggerStart, clearZoomEdit, seekTo, midOfCaption, bannerPreviewTime, sealDiscrete, boilPool, normalize, srcDims.w, srcDims.h, ratio],
  );

  /** Fit a source-aspect box into ~40% of the frame, centred (out-normalised). */
  const fitStickerBox = useCallback(
    (srcW: number, srcH: number) => {
      const aspect = srcH > 0 ? srcW / srcH : 1;
      let wPx = 0.4 * out.w;
      let hPx = wPx / aspect;
      if (hPx > 0.4 * out.h) {
        hPx = 0.4 * out.h;
        wPx = hPx * aspect;
      }
      const w = wPx / out.w;
      const h = hPx / out.h;
      return { x: 0.5 - w / 2, y: 0.5 - h / 2, w, h };
    },
    [out],
  );

  /** Register decoded sticker media and add its layer, placed + timed. */
  const addStickerLayer = useCallback(
    (source: 'image' | 'video', srcId: string, srcW: number, srcH: number, clipDur: number) => {
      sealDiscrete();
      const z = nextZ(projectRef.current);
      const layer = createStickerLayer(z, { source, srcId, srcW, srcH, clipDur });
      const box = fitStickerBox(srcW, srcH);
      layer.el.x = box.x;
      layer.el.y = box.y;
      layer.el.w = box.w;
      layer.el.h = box.h;
      layer.el.start = staggerStart();
      setLayers((ls) => [...ls, layer]);
      clearZoomEdit();
      select({ layer: layer.id });
      setSelectedAttachmentId(null);
      seekTo(layer.el.start + Math.min(0.5, layer.el.hold / 2));
    },
    [sealDiscrete, fitStickerBox, staggerStart, clearZoomEdit, seekTo],
  );

  /** Decode a sticker blob into an image / video element, then add the sticker
   *  under a fresh srcId. No library side effects (reused by library insert). */
  const ingestStickerBlob = useCallback(
    (blob: Blob, source: 'image' | 'video') => {
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      const srcId = freshId('stkmedia');
      stickerBlobs.current.set(srcId, blob);
      if (source === 'image') {
        const img = new Image();
        img.onload = () => {
          stickerMedia.current.set(srcId, img);
          addStickerLayer('image', srcId, img.naturalWidth, img.naturalHeight, 0);
        };
        img.onerror = () => say('That image couldn’t be opened.');
        img.src = url;
      } else {
        const v = document.createElement('video');
        v.src = url;
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.addEventListener('loadedmetadata', async () => {
          stickerMedia.current.set(srcId, v);
          addStickerLayer('video', srcId, v.videoWidth, v.videoHeight, await lengthOf(v));
        });
        v.addEventListener('error', () => say('That video couldn’t be opened.'));
      }
    },
    [addStickerLayer],
  );

  /** Decode a picked file into a sticker + auto-save the upload to the library. */
  const onStickerFile = useCallback(
    (file: File, source: 'image' | 'video') => {
      ingestStickerBlob(file, source);
      const name = file.name.replace(/\.[^./\\]+$/, '') || (source === 'video' ? 'Video sticker' : 'Image sticker');
      void saveUploadToLibrary(file, name, source === 'video' ? 'video' : 'image');
    },
    [ingestStickerBlob, saveUploadToLibrary],
  );

  const updateStickerEl = useCallback((id: string, patch: Partial<StickerElement>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'sticker' ? { ...l, el: { ...l.el, ...patch } } : l)));
  }, []);

  /** Register a decoded music track and add its layer, placed at the playhead. */
  const addMusicLayer = useCallback(
    (srcId: string, name: string, srcDuration: number) => {
      sealDiscrete();
      const z = nextZ(projectRef.current);
      const start = Math.max(0, Math.min(currentSec, Math.max(0, timelineDuration - 0.5)));
      const layer = createMusicLayer(z, { srcId, name, srcDuration }, start);
      setLayers((ls) => [...ls, layer]);
      clearZoomEdit();
      select({ layer: layer.id });
      setSelectedAttachmentId(null);
    },
    [sealDiscrete, currentSec, timelineDuration, clearZoomEdit],
  );

  /** Decode a music blob into an <audio> element, then add the music layer under
   *  a fresh srcId. No library side effects (reused by library insert). */
  const ingestMusicBlob = useCallback(
    (blob: Blob, name: string) => {
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      const srcId = freshId('musmedia');
      musicBlobs.current.set(srcId, blob);
      const a = new Audio();
      a.src = url;
      a.preload = 'auto';
      a.crossOrigin = 'anonymous';
      const onReady = async () => {
        a.removeEventListener('loadedmetadata', onReady);
        musicMedia.current.set(srcId, a);
        addMusicLayer(srcId, name, await lengthOf(a));
      };
      a.addEventListener('loadedmetadata', onReady);
      a.addEventListener('error', () => say('That audio couldn’t be opened.'));
    },
    [addMusicLayer],
  );

  /** Decode a picked audio file into a music layer + auto-save it to the library. */
  const onMusicFile = useCallback(
    (file: File) => {
      const name = file.name.replace(/\.[^.]+$/, '') || 'Audio';
      ingestMusicBlob(file, name);
      void saveUploadToLibrary(file, name, 'audio');
    },
    [ingestMusicBlob, saveUploadToLibrary],
  );

  const updateMusicEl = useCallback((id: string, patch: Partial<MusicElement>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'music' ? { ...l, el: { ...l.el, ...patch } } : l)));
  }, []);

  // ---- asset library: insert a COPY into the current project ----
  const insertFromLibrary = useCallback(
    (entry: LibraryEntry, intent: LibraryIntent) => {
      // The decode paths mint a fresh srcId and register the blob in this
      // project's media refs, so the project stays self-contained — deleting the
      // library entry later can never affect a project that already used it.
      if (intent === 'clip') ingestClipBlob(entry.blob, entry.name);
      else if (intent === 'sticker-image') ingestStickerBlob(entry.blob, 'image');
      else if (intent === 'sticker-video') ingestStickerBlob(entry.blob, 'video');
      else ingestMusicBlob(entry.blob, entry.name);
    },
    [ingestClipBlob, ingestStickerBlob, ingestMusicBlob],
  );

  /** "Upload new file" from within the browser → trigger the matching picker. */
  const libraryUploadNew = useCallback((intent: LibraryIntent) => {
    setLibraryOpen(null);
    if (intent === 'clip') clipInput.current?.click();
    else if (intent === 'sticker-image') stickerImageInput.current?.click();
    else if (intent === 'sticker-video') stickerVideoInput.current?.click();
    else musicInput.current?.click();
  }, []);

  /** A file dropped directly onto the library browser — uploads it without the
   *  hidden-input round trip. */
  const libraryUploadFile = useCallback(
    (intent: LibraryIntent, file: File) => {
      setLibraryOpen(null);
      if (intent === 'clip') void onFiles([file]);
      else if (intent === 'sticker-image') onStickerFile(file, 'image');
      else if (intent === 'sticker-video') onStickerFile(file, 'video');
      else onMusicFile(file);
    },
    [onFiles, onStickerFile, onMusicFile],
  );

  const libraryPick = useCallback(
    (entry: LibraryEntry) => {
      const intent = libraryOpen;
      setLibraryOpen(null);
      if (intent) insertFromLibrary(entry, intent);
    },
    [libraryOpen, insertFromLibrary],
  );

  const libraryRename = useCallback(
    (id: string, name: string) => {
      void (async () => {
        try {
          await renameLibraryEntry(id, name);
          await refreshLibrary();
        } catch {
          /* ignore */
        }
      })();
    },
    [refreshLibrary],
  );

  const libraryDelete = useCallback(
    (id: string) => {
      void (async () => {
        try {
          await deleteLibraryEntry(id);
          await refreshLibrary();
        } catch {
          /* ignore */
        }
      })();
    },
    [refreshLibrary],
  );

  const updateCaptionEl = useCallback((layerId: string, patch: Partial<Caption> | Partial<TypewriterCaption>) => {
    setLayers((ls) =>
      ls.map((l) => (l.id === layerId && l.kind === 'caption' ? { ...l, el: { ...l.el, ...patch } as CaptionEl } : l)),
    );
  }, []);

  // ---- find & replace across caption / typewriter text (current project) ----
  /** Every caption/typewriter element's live text, ordered by start time. */
  const captionsForFind = useMemo<CaptionText[]>(
    () =>
      layers
        .filter((l): l is CaptionLayer => l.kind === 'caption')
        .slice()
        .sort((a, b) => a.el.start - b.el.start)
        .map((l) => ({ id: l.id, text: l.el.text, label: l.el.text.split('\n')[0] || l.name })),
    [layers],
  );

  /** Replace one occurrence in a single caption — one undo entry. */
  const replaceOneCaption = useCallback(
    (layerId: string, at: number, search: string, replacement: string, caseSensitive: boolean) => {
      const src = projectRef.current.layers;
      const layer = src.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'caption') return;
      const next = replaceOneAt(layer.el.text, at, search, replacement, caseSensitive);
      if (next === null) return; // stale index — the text changed under us
      sealDiscrete();
      setLayers(src.map((l) => (l.id === layerId && l.kind === 'caption' ? { ...l, el: { ...l.el, text: next } as CaptionEl } : l)));
      select({ layer: layerId });
    },
    [sealDiscrete],
  );

  /** Replace EVERY occurrence across all captions in ONE undo step. Returns count. */
  const replaceAllCaptions = useCallback(
    (search: string, replacement: string, caseSensitive: boolean): number => {
      if (!search) return 0;
      const src = projectRef.current.layers;
      let count = 0;
      const next = src.map((l) => {
        if (l.kind !== 'caption') return l;
        const r = replaceAllInText(l.el.text, search, replacement, caseSensitive);
        if (r.n === 0) return l;
        count += r.n;
        return { ...l, el: { ...l.el, text: r.text } as CaptionEl };
      });
      if (count === 0) return 0;
      sealDiscrete(); // single seal + single setLayers → one undoable action
      setLayers(next);
      return count;
    },
    [sealDiscrete],
  );

  const updateBanner = useCallback(
    (id: string, patch: Partial<BannerLayer>) => {
      let applied = patch;
      // Freeze/hold shifts the frozen window, which must stay clear of every other
      // banner's window and every Time Machine warp — clamp it and flag conflicts.
      if (patch.freeze !== undefined || patch.hold !== undefined) {
        const cur = bannerLayers(projectRef.current).find((b) => b.id === id);
        if (cur) {
          const blocked = bannerBlockedSpans(projectRef.current, id);
          let conflicted = false;
          applied = { ...patch };
          if (patch.freeze !== undefined) {
            const fit = fitBannerFreeze(patch.freeze, patch.hold ?? cur.hold, blocked, timelineDuration);
            applied.freeze = fit.freeze;
            conflicted = fit.blocked;
          } else if (patch.hold !== undefined) {
            const fit = fitBannerHold(cur.freeze, patch.hold, blocked);
            applied.hold = fit.hold;
            conflicted = fit.blocked;
          }
          setBannerConflict(
            conflicted
              ? 'Freeze/hold can’t overlap another banner or a Time Machine warp — snapped to the nearest free spot.'
              : null,
          );
        }
      }
      setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'banner' ? { ...l, ...applied } : l)));
    },
    [timelineDuration],
  );

  const updateBannerStyle = useCallback((id: string, patch: Partial<BannerStyle>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'banner' ? { ...l, style: { ...l.style, ...patch } } : l)));
  }, []);

  const updateSketchEl = useCallback((id: string, patch: Partial<SketchElement>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'sketch' ? { ...l, el: { ...l.el, ...patch } } : l)));
  }, []);

  const commitSketchStroke = useCallback((id: string, stroke: SketchStroke) => {
    sealDiscrete(); // each committed stroke is its own undo step
    setLayers((ls) =>
      ls.map((l) => (l.id === id && l.kind === 'sketch' ? { ...l, el: { ...l.el, strokes: [...l.el.strokes, stroke] } } : l)),
    );
  }, [sealDiscrete]);

  const undoSketchStroke = useCallback((id: string) => {
    sealDiscrete();
    setLayers((ls) =>
      ls.map((l) => (l.id === id && l.kind === 'sketch' ? { ...l, el: { ...l.el, strokes: l.el.strokes.slice(0, -1) } } : l)),
    );
  }, [sealDiscrete]);

  const clearSketchStrokes = useCallback((id: string) => {
    sealDiscrete();
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'sketch' ? { ...l, el: { ...l.el, strokes: [] } } : l)));
  }, [sealDiscrete]);

  const updateHighlighterEl = useCallback((id: string, patch: Partial<Highlighter>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'highlighter' ? { ...l, el: { ...l.el, ...patch } } : l)));
  }, []);

  const updateDramaticEl = useCallback((id: string, patch: Partial<DramaticWord>) => {
    setLayers((ls) => ls.map((l) => (l.id === id && l.kind === 'dramatic' ? { ...l, el: { ...l.el, ...patch } } : l)));
  }, []);

  /**
   * Toggle a layer's `hidden` / `locked` flag as its own undo entry. Written as
   * two explicit spreads rather than a computed key so each spread keeps its
   * layer variant (a computed key would collapse the discriminated union).
   */
  const toggleLayerFlag = useCallback(
    (id: string, flag: 'hidden' | 'locked') => {
      sealDiscrete();
      setLayers((ls) =>
        ls.map((l): Layer => {
          if (l.id !== id) return l;
          return flag === 'hidden' ? { ...l, hidden: !l.hidden } : { ...l, locked: !l.locked };
        }),
      );
    },
    [sealDiscrete],
  );

  /** Its own `name`: the one label shown everywhere it turns up. */
  const renameLayer = useCallback(
    (id: string, name: string) => {
      sealDiscrete();
      setLayers((ls) => ls.map((l): Layer => (l.id === id ? { ...l, name } : l)));
    },
    [sealDiscrete],
  );

  const removeLayer = useCallback(
    (id: string) => {
      if (projectRef.current.layers.find((l) => l.id === id)?.locked) return;
      sealDiscrete();
      setLayers((ls) => ls.filter((l) => l.id !== id));
      select((now) => (now.layer === id ? NOTHING : {}));
      setSelectedAttachmentId(null);
      clearZoomEdit();
    },
    [clearZoomEdit, sealDiscrete],
  );

  const moveLayer = useCallback((id: string, dir: -1 | 1) => {
    sealDiscrete();
    setLayers((ls) => {
      const overlays = ls.filter((l) => l.kind !== 'zoom' && l.kind !== 'timemachine').sort((a, b) => a.z - b.z);
      const idx = overlays.findIndex((l) => l.id === id);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= overlays.length) return ls;
      const a = overlays[idx];
      const b = overlays[j];
      return ls.map((l) => (l.id === a.id ? { ...l, z: b.z } : l.id === b.id ? { ...l, z: a.z } : l));
    });
  }, [sealDiscrete]);

  /** Duplicate any selected overlay layer with all its settings (Cmd/Ctrl+D). */
  const duplicateLayer = useCallback(
    (id: string) => {
      const layer = layers.find((l) => l.id === id);
      if (!layer) return;
      if (layer.kind === 'zoom' || layer.kind === 'timemachine') {
        say('There’s only ever one of these. Add to it instead.');
        return;
      }
      if (layer.kind === 'banner') {
        // Banners are multi-instance but their freeze+hold windows must not overlap —
        // drop the copy at the next clear spot after everything currently placed.
        const blocked = bannerBlockedSpans(projectRef.current);
        const lastEnd = blocked.reduce((m, s) => Math.max(m, s.end === Infinity ? m : s.end), 0);
        const cap = mediaKind === 'video' ? timelineDuration : Math.max(timelineDuration, 6);
        const fit = fitBannerFreeze(lastEnd + 0.1, layer.hold, blocked, cap);
        const clone = structuredClone(layer);
        clone.id = freshId('banner');
        clone.z = nextZ(projectRef.current);
        clone.freeze = fit.freeze;
        sealDiscrete();
        setLayers((ls) => [...ls, clone]);
        clearZoomEdit();
        select({ layer: clone.id });
        setSelectedAttachmentId(null);
        setBannerConflict(null);
        seekTo(bannerPreviewTime(clone));
        return;
      }
      if (layer.kind === 'music') {
        // A music layer owns a single <audio> element by srcId; two layers can't
        // share it. Add another track instead.
        say('Audio can’t be duplicated. Add it again instead.');
        return;
      }
      const clone = structuredClone(layer) as Extract<Layer, { el: unknown }>;
      clone.id = freshId(clone.kind);
      clone.z = nextZ(projectRef.current);
      clone.el.id = freshId('el');
      const nudge = (v: number) => Math.max(0.02, Math.min(0.95, v + 0.03));
      if (clone.kind === 'dramatic') {
        // Words never overlap in time — drop the copy into the first free gap.
        const gap = findDramaticGap(dramaticSpans(projectRef.current.layers), timelineDuration, clone.el.duration);
        if (!gap) {
          say('There’s no room for another word.');
          return;
        }
        clone.el.start = gap.start;
        clone.el.duration = Math.min(clone.el.duration, gap.duration);
      } else if (clone.kind === 'caption') {
        clone.el.x = nudge(clone.el.x);
        clone.el.y = nudge(clone.el.y);
        if (clone.el.kind === 'boil') {
          const len = clone.el.end - clone.el.start;
          const s = Math.min(clone.el.start + 0.3, Math.max(0, timelineDuration - len));
          clone.el.start = s;
          clone.el.end = s + len;
        } else {
          const total = clone.el.typingDur + clone.el.holdDur + (clone.el.deleteEnabled ? clone.el.deleteDur : 0);
          clone.el.start = Math.min(clone.el.start + 0.3, Math.max(0, timelineDuration - total));
        }
      } else {
        // sketch / highlighter / sticker: offset in time + on-canvas so it's visible.
        if ('x' in clone.el) {
          clone.el.x = nudge(clone.el.x);
          clone.el.y = nudge(clone.el.y);
        }
        clone.el.start = Math.min(clone.el.start + 0.3, Math.max(0, timelineDuration - 0.2));
      }
      sealDiscrete();
      setLayers((ls) => [...ls, clone]);
      clearZoomEdit();
      select({ layer: clone.id });
      setSelectedAttachmentId(null);
    },
    [layers, mediaKind, timelineDuration, sealDiscrete, clearZoomEdit, seekTo, bannerPreviewTime],
  );

  // ---- attachments ----
  const attachMid = useCallback((el: CaptionEl, att: Attachment): number => {
    const sw = staticWindowOf(el);
    if (!sw) return midOfCaption(el);
    return Math.max(sw.start, Math.min(sw.end - 0.01, sw.start + att.startInStatic + att.duration / 2));
  }, [midOfCaption]);

  const addAttachment = useCallback(
    (layerId: string, type: AttachmentType) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'caption') return;
      const sw = staticWindowOf(layer.el);
      if (!sw) return;
      sealDiscrete();
      const dur = Math.max(0.2, Math.min(1.2, sw.end - sw.start));
      const att = createAttachment({ type, duration: dur, startInStatic: 0, wordStart: 0, wordEnd: 0 });
      updateCaptionEl(layerId, { attachments: [...layer.el.attachments, att] } as Partial<CaptionEl>);
      select({ layer: layerId });
      setSelectedAttachmentId(att.id);
      seekTo(attachMid(layer.el, att));
    },
    [layers, updateCaptionEl, seekTo, attachMid, sealDiscrete],
  );

  const updateAttachment = useCallback(
    (layerId: string, attId: string, patch: Partial<Attachment>) => {
      setLayers((ls) =>
        ls.map((l) =>
          l.id === layerId && l.kind === 'caption'
            ? { ...l, el: { ...l.el, attachments: l.el.attachments.map((a) => (a.id === attId ? { ...a, ...patch } : a)) } as CaptionEl }
            : l,
        ),
      );
    },
    [],
  );

  const removeAttachment = useCallback((layerId: string, attId: string) => {
    sealDiscrete();
    setLayers((ls) =>
      ls.map((l) =>
        l.id === layerId && l.kind === 'caption'
          ? { ...l, el: { ...l.el, attachments: l.el.attachments.filter((a) => a.id !== attId) } as CaptionEl }
          : l,
      ),
    );
    setSelectedAttachmentId((s) => (s === attId ? null : s));
  }, [sealDiscrete]);

  const selectAttachment = useCallback(
    (layerId: string, attId: string) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'caption') return;
      clearZoomEdit();
      select({ layer: layerId });
      setSelectedAttachmentId(attId);
      const att = layer.el.attachments.find((a) => a.id === attId);
      if (att) seekTo(attachMid(layer.el, att));
    },
    [layers, clearZoomEdit, seekTo, attachMid],
  );

  // ---- zoom keyframes ----
  const landingOf = useCallback(
    (kf: ZoomKeyframe) => Math.min(kf.start + kf.duration, timelineDuration),
    [timelineDuration],
  );

  const selectZoomKf = useCallback(
    (layerId: string, kfId: string) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'zoom') return;
      const kf = layer.keyframes.find((k) => k.id === kfId);
      select({ layer: layerId });
      setSelectedAttachmentId(null);
      setSelectedZoomKfId(kfId);
      if (kf) {
        setEditingZoomBoth(true);
        compRef.current?.editZoomAt(landingOf(kf));
        setCurrentSec(landingOf(kf));
      }
    },
    [layers, landingOf],
  );

  const addZoomKeyframe = useCallback(
    (rect: ZoomRect) => {
      if (!zoom) return;
      sealDiscrete();
      const total = mediaKind === 'video' ? timelineDuration : Math.max(timelineDuration, 6);
      const isFirst = zoom.keyframes.length === 0;
      const prevEnd = zoom.keyframes.reduce((m, k) => Math.max(m, k.start + k.duration), 0);
      // First zoom (the classic "static zoom / Ken Burns" look): centre it so the
      // clip gets an equal hold → zoom → hold. Later zooms chain off the previous.
      const dur = isFirst ? Math.min(3, total * 0.5) : 1;
      const start = isFirst ? Math.max(0, (total - dur) / 2) : Math.min(prevEnd + 0.3, Math.max(0, total - 0.5));
      const kf = createZoom({ start, duration: dur, rect });
      setLayers((ls) => ls.map((l) => (l.id === zoom.id && l.kind === 'zoom' ? { ...l, keyframes: [...l.keyframes, kf] } : l)));
      select({ layer: zoom.id });
      setSelectedZoomKfId(kf.id);
      setEditingZoomBoth(true);
      const landing = Math.min(start + dur, total);
      compRef.current?.editZoomAt(landing);
      setCurrentSec(landing);
    },
    [zoom, mediaKind, timelineDuration, sealDiscrete],
  );

  const updateZoomKf = useCallback((layerId: string, kfId: string, patch: Partial<ZoomKeyframe>) => {
    setLayers((ls) =>
      ls.map((l) => (l.id === layerId && l.kind === 'zoom' ? { ...l, keyframes: l.keyframes.map((k) => (k.id === kfId ? { ...k, ...patch } : k)) } : l)),
    );
  }, []);

  const removeZoomKf = useCallback(
    (layerId: string, kfId: string) => {
      sealDiscrete();
      setLayers((ls) => ls.map((l) => (l.id === layerId && l.kind === 'zoom' ? { ...l, keyframes: l.keyframes.filter((k) => k.id !== kfId) } : l)));
      setSelectedZoomKfId((s) => (s === kfId ? null : s));
      setEditingZoomBoth(false);
      compRef.current?.exitEdit();
    },
    [sealDiscrete],
  );

  const onZoomRectChange = useCallback(
    (rect: ZoomRect) => {
      if (selectedLayerId && selectedZoomKfId) updateZoomKf(selectedLayerId, selectedZoomKfId, { rect });
    },
    [selectedLayerId, selectedZoomKfId, updateZoomKf],
  );

  // ---- time-machine (free-form speed curve) ----
  const editTimeMachinePoints = useCallback((layerId: string, points: SpeedPoint[]) => {
    setLayers((ls) => ls.map((l) => (l.id === layerId && l.kind === 'timemachine' ? { ...l, points } : l)));
  }, []);

  const selectSpeedPoint = useCallback(
    (layerId: string, idx: number) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'timemachine') return;
      clearZoomEdit();
      select({ layer: layerId });
      setSelectedAttachmentId(null);
      setSelectedSpeedIdx(idx);
      const p = layer.points[idx];
      if (p) seekTo(Math.min(Math.max(0, p.t), timelineDuration));
    },
    [layers, clearZoomEdit, seekTo, timelineDuration],
  );

  /** Click the lane → append a free point, select it, seek to it. */
  const addSpeedPoint = useCallback(
    (layerId: string, t: number, speed: number) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'timemachine') return;
      sealDiscrete();
      const next = [...layer.points, { t: Math.max(0, t), speed: clampSpeed(speed) }];
      editTimeMachinePoints(layerId, next);
      select({ layer: layerId });
      setSelectedAttachmentId(null);
      setSelectedSpeedIdx(next.length - 1);
      seekTo(Math.min(Math.max(0, t), timelineDuration));
    },
    [layers, sealDiscrete, editTimeMachinePoints, seekTo, timelineDuration],
  );

  /** Drag a point (continuous — the history debounce coalesces the burst). */
  const moveSpeedPoint = useCallback(
    (layerId: string, idx: number, t: number, speed: number) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'timemachine') return;
      editTimeMachinePoints(layerId, layer.points.map((p, i) => (i === idx ? { t: Math.max(0, t), speed: clampSpeed(speed) } : p)));
      setSelectedSpeedIdx(idx);
    },
    [layers, editTimeMachinePoints],
  );

  const removeSpeedPoint = useCallback(
    (layerId: string, idx: number) => {
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || layer.kind !== 'timemachine') return;
      sealDiscrete();
      editTimeMachinePoints(layerId, layer.points.filter((_, i) => i !== idx));
      setSelectedSpeedIdx(null);
    },
    [layers, sealDiscrete, editTimeMachinePoints],
  );

  const setSpeedPointSpeed = useCallback(
    (idx: number, speed: number) => {
      if (!timeMachine) return;
      editTimeMachinePoints(timeMachine.id, timeMachine.points.map((p, i) => (i === idx ? { ...p, speed: clampSpeed(speed) } : p)));
    },
    [timeMachine, editTimeMachinePoints],
  );

  /** Preset: drop a localised region (1× → held speed → 1×) at the playhead. */
  const addSpeedRegion = useCallback(
    (speed: number) => {
      if (!timeMachine) return;
      sealDiscrete();
      const start = Math.max(0, Math.min(currentSec, Math.max(0, timelineDuration - 0.3)));
      const ramp = speed <= 0.02 ? FREEZE_RAMP : REGION_RAMP;
      editTimeMachinePoints(timeMachine.id, applySpeedRegion(timeMachine.points, { start, speed, ramp, hold: REGION_HOLD }));
      select({ layer: timeMachine.id });
      setSelectedAttachmentId(null);
      setSelectedSpeedIdx(null);
      seekTo(Math.min(start + ramp + REGION_HOLD / 2, timelineDuration));
    },
    [timeMachine, currentSec, timelineDuration, sealDiscrete, editTimeMachinePoints, seekTo],
  );

  const clearSpeedCurve = useCallback(() => {
    if (!timeMachine) return;
    sealDiscrete();
    editTimeMachinePoints(timeMachine.id, []);
    setSelectedSpeedIdx(null);
  }, [timeMachine, sealDiscrete, editTimeMachinePoints]);

  const updateTimeMachine = useCallback((layerId: string, patch: Partial<TimeMachineLayer>) => {
    sealDiscrete();
    setLayers((ls) => ls.map((l) => (l.id === layerId && l.kind === 'timemachine' ? { ...l, ...patch } : l)));
  }, [sealDiscrete]);

  // ---- selecting a layer (list / timeline) ----
  const selectLayer = useCallback(
    (id: string) => {
      const layer = layers.find((l) => l.id === id);
      if (!layer) return;
      if (selectedLayerId !== id) setBannerConflict(null); // it was about another one
      select({ layer: id });
      setSelectedAttachmentId(null);
      if (layer.kind === 'zoom') {
        const first = layer.keyframes[0];
        if (first) selectZoomKf(id, first.id);
        else {
          clearZoomEdit();
        }
        return;
      }
      if (layer.kind === 'timemachine') {
        clearZoomEdit();
        setSelectedSpeedIdx(null);
        return;
      }
      setSelectedSpeedIdx(null);
      if (editingRef.current) clearZoomEdit();
      // Go to where it can be seen, unless it can be already.
      const { start, end } = layerSpan(layer);
      const edge = Math.min(0.3, (end - start) / 4);
      if (currentSec > start + edge && currentSec < end - edge) return;
      if (layer.kind === 'banner') seekTo(bannerPreviewTime(layer));
      else if (layer.kind === 'caption') seekTo(midOfCaption(layer.el));
      else if (layer.kind === 'sketch') seekTo(layer.el.start + layer.el.animationDur + Math.min(0.3, layer.el.freezeDur / 2));
      else if (layer.kind === 'highlighter') seekTo(layer.el.start + Math.min(0.5, layer.el.duration / 2));
      else if (layer.kind === 'dramatic') seekTo(layer.el.start + Math.min(0.5, layer.el.duration / 2));
      else if (layer.kind === 'sticker') seekTo(layer.el.start + Math.min(0.5, layer.el.hold / 2));
    },
    [layers, selectedLayerId, currentSec, selectZoomKf, clearZoomEdit, seekTo, midOfCaption, bannerPreviewTime],
  );

  // ---- playback (real play/pause toggle reflecting the compositor state) ----
  const play = useCallback(() => {
    stopShuttleLoop();
    transportRate.current = 1; // real forward is the 1x transport step
    setEditingZoomBoth(false);
    // From the playhead, or from the start if that is where it has got to.
    const from = currentSec >= timelineDuration - 0.05 ? 0 : currentSec;
    compRef.current?.playPreview(from);
    setIsPlaying(true);
  }, [currentSec, timelineDuration, stopShuttleLoop]);

  /** Restart: jump the playhead to 0 and play from the top, whatever the current
   *  position or play state (distinct from play(), which resumes from the cursor). */
  const playFromStart = useCallback(() => {
    setEditingZoomBoth(false);
    stopShuttleLoop();
    transportRate.current = 1;
    setCurrentSec(0);
    compRef.current?.playPreview(0);
    setIsPlaying(true);
  }, [stopShuttleLoop]);

  const pause = useCallback(() => {
    stopShuttleLoop();
    compRef.current?.stop();
    setIsPlaying(false);
  }, [stopShuttleLoop]);

  const togglePlay = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, pause, play]);

  // Leaving the app stops it playing, but never an export: that is it playing too.
  useEffect(() => {
    if (!active && !busy) pause();
  }, [active, busy, pause]);

  // ---- J/K/L shuttle transport + arrow frame-step / nudge ----
  //
  // L = play forward, J = play backward, K = pause; repeated J/L accelerate
  // through 1x → 2x → 4x (NLE convention). Forward 1x reuses the real preview
  // (so audio plays); every other rate — accelerated forward or ANY backward —
  // is driven by a scrub-based shuttle loop (muted; reverse audio isn't
  // meaningful), advancing the playhead by rate·dt and seeking each frame.
  // (shuttleRAF / transportRate / stopShuttleLoop are declared up by seekTo.)
  const durationRef = useRef(timelineDuration);
  durationRef.current = timelineDuration;

  /** Halt every transport (real preview + shuttle) and settle paused. */
  const haltTransport = useCallback(() => {
    stopShuttleLoop();
    compRef.current?.stop();
    setIsPlaying(false);
  }, [stopShuttleLoop]);

  const runShuttle = useCallback((rate: number) => {
    stopShuttleLoop();
    compRef.current?.stop(); // take over from any real preview
    transportRate.current = rate;
    setIsPlaying(true);
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000); // clamp long frames
      last = now;
      const cur = compRef.current?.currentTimeSec() ?? 0;
      const total = Math.max(0.001, durationRef.current);
      let next = cur + transportRate.current * dt;
      let hitEnd = false;
      if (next <= 0) { next = 0; hitEnd = transportRate.current < 0; }
      if (next >= total) { next = total; hitEnd = transportRate.current > 0; }
      setCurrentSec(next);
      compRef.current?.scrubTo(next);
      if (hitEnd) { // ran off the start / end — settle paused there
        transportRate.current = 0;
        shuttleRAF.current = null;
        setIsPlaying(false);
        return;
      }
      shuttleRAF.current = requestAnimationFrame(tick);
    };
    shuttleRAF.current = requestAnimationFrame(tick);
  }, [stopShuttleLoop]);

  /** L: start / accelerate forward. First forward step is real 1x playback. */
  const shuttleForward = useCallback(() => {
    const r = transportRate.current;
    if (r <= 0) {
      // From paused or reverse → real 1x forward (with audio).
      stopShuttleLoop();
      transportRate.current = 1;
      play();
    } else {
      // Already forward → 1x(real) → 2x → 4x via the shuttle.
      runShuttle(Math.min(4, r * 2));
    }
  }, [play, runShuttle, stopShuttleLoop]);

  /** J: start / accelerate backward (always shuttle; no reverse audio). */
  const shuttleBackward = useCallback(() => {
    const r = transportRate.current;
    runShuttle(r >= 0 ? -1 : Math.max(-4, r * 2));
  }, [runShuttle]);

  /** Step the playhead by exactly `dir` editing frames (halts any transport). */
  const stepFrame = useCallback(
    (dir: number) => {
      haltTransport();
      const cur = compRef.current?.currentTimeSec() ?? currentSec;
      const next = Math.max(0, Math.min(timelineDuration, cur + dir * FRAME_SEC));
      seekTo(next);
    },
    [haltTransport, currentSec, timelineDuration, seekTo],
  );

  // ---- timeline markers (labelled instants on the output clock) ----
  //
  // Markers are project data like everything else, so every mutation goes through
  // the same snapshot history: label / colour / time-field edits seal their own
  // undo entry, while a pin DRAG streams unsealed so the history debounce
  // coalesces the burst into one step (the pattern the speed curve and volume
  // curves already use).

  /** Drop a marker at the playhead. Refuses a second marker at the same instant. */
  const addMarkerAt = useCallback(
    (t: number) => {
      if (!mediaKind) return;
      const at = Math.max(0, Math.min(t, timelineDuration));
      const existing = markerAt(markers, at);
      if (existing) {
        setSelectedMarkerId(existing.id);
        say('There’s already a marker here.');
        return;
      }
      sealDiscrete();
      const m = createMarker(at, markers.length);
      setMarkers((ms) => [...ms, m]);
      setSelectedMarkerId(m.id);
    },
    [mediaKind, timelineDuration, markers, sealDiscrete],
  );

  const addMarkerAtPlayhead = useCallback(() => {
    addMarkerAt(compRef.current?.currentTimeSec() ?? currentSec);
  }, [addMarkerAt, currentSec]);

  const editMarker = useCallback(
    (id: string, patch: Partial<Marker>, discrete = false) => {
      if (discrete) sealDiscrete();
      setMarkers((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    },
    [sealDiscrete],
  );

  /** Streamed pin drag — clamped to the timeline, no seal (see the note above). */
  const moveMarker = useCallback((id: string, t: number) => {
    setMarkers((ms) => ms.map((m) => (m.id === id ? { ...m, t: Math.max(0, t) } : m)));
    setSelectedMarkerId(id);
  }, []);

  const removeMarker = useCallback(
    (id: string) => {
      sealDiscrete();
      setMarkers((ms) => ms.filter((m) => m.id !== id));
      setSelectedMarkerId((cur) => (cur === id ? null : cur));
    },
    [sealDiscrete],
  );

  /** Select a marker and park the playhead on it. */
  const selectMarker = useCallback(
    (id: string) => {
      setSelectedMarkerId(id);
      deselect(); // markers are listed with the project's own settings
      const m = markers.find((x) => x.id === id);
      if (m) seekTo(Math.max(0, Math.min(m.t, timelineDuration)));
    },
    [markers, seekTo, timelineDuration, deselect],
  );

  /** ⌥← / ⌥→ : walk the playhead to the previous / next marker. */
  const jumpMarker = useCallback(
    (dir: 1 | -1) => {
      const from = compRef.current?.currentTimeSec() ?? currentSec;
      const m = stepMarker(markers, from, dir);
      if (!m) {
        say(dir === 1 ? 'No marker after this one' : 'No marker before this one');
        return;
      }
      haltTransport();
      setSelectedMarkerId(m.id);
      seekTo(Math.max(0, Math.min(m.t, timelineDuration)));
    },
    [markers, currentSec, haltTransport, seekTo, timelineDuration],
  );

  /**
   * Nudge the selected placeable overlay's on-canvas position (normalised).
   * Applies the delta inside a functional setLayers updater — NOT from a captured
   * `el.x/el.y` — so a fast burst of key-repeat presses accumulates on the latest
   * state instead of collapsing to a single step. Coalesces into one undo entry.
   */
  const nudgeSelected = useCallback(
    (dx: number, dy: number) => {
      const id = selectedLayerId;
      if (!id) return;
      const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
      setLayers((ls) =>
        ls.map((l): Layer => {
          if (l.id !== id) return l;
          // Narrow per kind (separate returns) so each el spread keeps its type.
          switch (l.kind) {
            case 'caption':
              return { ...l, el: { ...l.el, x: clamp01(l.el.x + dx), y: clamp01(l.el.y + dy) } };
            case 'sketch':
              return { ...l, el: { ...l.el, x: clamp01(l.el.x + dx), y: clamp01(l.el.y + dy) } };
            case 'highlighter':
              return { ...l, el: { ...l.el, x: clamp01(l.el.x + dx), y: clamp01(l.el.y + dy) } };
            case 'dramatic':
              return { ...l, el: { ...l.el, x: clamp01(l.el.x + dx), y: clamp01(l.el.y + dy) } };
            case 'sticker':
              return { ...l, el: { ...l.el, x: clamp01(l.el.x + dx), y: clamp01(l.el.y + dy) } };
            default:
              return l;
          }
        }),
      );
    },
    [selectedLayerId],
  );

  // Tear down the shuttle loop on unmount.
  useEffect(() => () => stopShuttleLoop(), [stopShuttleLoop]);

  const onScrub = useCallback(
    (sec: number) => {
      setCurrentSec(sec);
      stopShuttleLoop();
      if (editingRef.current) compRef.current?.editZoomAt(sec);
      else {
        compRef.current?.scrubTo(sec); // scrubbing stops playback
        setIsPlaying(false);
      }
    },
    [stopShuttleLoop],
  );

  /** Delete whatever is selected. A cut can't go, but what is on it can. */
  const deleteSelected = useCallback(() => {
    if (selectedLayerId) requestDelete(selectedLayerId);
    else if (selectedClipId) removeClip(selectedClipId);
    else if (selectedBoundary !== null) setTransition(selectedBoundary, { kind: 'cut', duration: 0 }, true);
  }, [selectedLayerId, selectedClipId, selectedBoundary, requestDelete, removeClip, setTransition]);

  const duplicateSelected = useCallback(() => {
    if (selectedLayerId) duplicateLayer(selectedLayerId);
    else if (selectedClipId) duplicateClip(selectedClipId);
  }, [selectedLayerId, selectedClipId, duplicateLayer, duplicateClip]);

  // ---- keyboard: playing, moving about, and doing things to what is selected ----
  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      const editable = isEditableTarget(e);
      const mod = hasMod(e);

      if ((e.key === 'Delete' || e.key === 'Backspace') && !editable) {
        e.preventDefault();
        deleteSelected();
        return;
      }

      // Spacebar toggles preview — but never while typing in a field, and never
      // on top of pressing the button that happens to have the focus.
      if ((e.key === ' ' || e.code === 'Space') && !editable && !mod) {
        const on = e.target instanceof Element && e.target.closest('button, a, input, [role="button"]');
        if (!mediaKind || (on && on.matches(':focus-visible'))) return;
        e.preventDefault();
        togglePlay();
        return;
      }
      if ((e.key === 'Home' || e.key === 'End') && !editable && !mod && mediaKind) {
        e.preventDefault();
        seekTo(e.key === 'Home' ? 0 : timelineDuration);
        return;
      }
      // Cmd/Ctrl+D duplicates the selected layer, or the selected clip if no layer.
      if (mod && (e.key === 'd' || e.key === 'D')) {
        if (editable) return;
        e.preventDefault();
        duplicateSelected();
        return;
      }
      // Cmd/Ctrl+C copies the selected clip; Cmd/Ctrl+V pastes it after the
      // selection (never while typing, and only when a clip — not a layer — is
      // the active selection, so text-field copy/paste is untouched).
      if (mod && (e.key === 'c' || e.key === 'C') && !editable && !selectedLayerId && selectedClipId) {
        e.preventDefault();
        copyClip(selectedClipId);
        return;
      }
      if (mod && (e.key === 'v' || e.key === 'V') && !editable && !selectedLayerId && clipClipboard.current) {
        e.preventDefault();
        pasteClip();
        return;
      }
      // 'S' splits the clip under the playhead (NLE razor convention).
      if ((e.key === 's' || e.key === 'S') && !editable && !mod) {
        if (!mediaKind) return;
        e.preventDefault();
        splitAtPlayhead();
        return;
      }
      // 'M' drops a marker at the playhead (the NLE convention).
      if ((e.key === 'm' || e.key === 'M') && !editable && !mod && !e.altKey) {
        if (!mediaKind) return;
        e.preventDefault();
        addMarkerAtPlayhead();
        return;
      }
      // ⌥←/⌥→ walks the playhead between markers. Checked BEFORE the plain-arrow
      // branch below, which would otherwise swallow it (Alt isn't part of `mod`).
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey && !editable && !mod) {
        if (!mediaKind) return;
        e.preventDefault();
        jumpMarker(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      // Arrows: selection-aware. A placeable element selected → nudge its
      // on-canvas position (Shift = bigger jump); otherwise Left/Right frame-step
      // the playhead by one editing frame (Up/Down ignored — the playhead is 1-D).
      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
        !editable &&
        !mod
      ) {
        if (!mediaKind) return;
        if (isPlaceable(selectedLayer) && !selectedLayer.locked) {
          e.preventDefault();
          const s = e.shiftKey ? 0.02 : 0.004; // normalised nudge step
          if (e.key === 'ArrowLeft') nudgeSelected(-s, 0);
          else if (e.key === 'ArrowRight') nudgeSelected(s, 0);
          else if (e.key === 'ArrowUp') nudgeSelected(0, -s);
          else nudgeSelected(0, s);
          return;
        }
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepFrame(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepFrame(1); }
        return;
      }
      // J / K / L shuttle transport (guard auto-repeat so held J/L don't
      // race through the speed steps; K is idempotent).
      if ((e.key === 'j' || e.key === 'J') && !editable && !mod) {
        if (!mediaKind || e.repeat) return;
        e.preventDefault();
        shuttleBackward();
        return;
      }
      if ((e.key === 'k' || e.key === 'K') && !editable && !mod) {
        if (!mediaKind) return;
        e.preventDefault();
        haltTransport();
        return;
      }
      if ((e.key === 'l' || e.key === 'L') && !editable && !mod) {
        if (!mediaKind || e.repeat) return;
        e.preventDefault();
        shuttleForward();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    seekTo, timelineDuration,
    listening, togglePlay, deleteSelected, duplicateSelected, selectedLayerId, mediaKind,
    splitAtPlayhead, selectedLayer, nudgeSelected, stepFrame, shuttleBackward, shuttleForward, haltTransport,
    selectedClipId, copyClip, pasteClip, addMarkerAtPlayhead, jumpMarker,
  ]);

  // ---- canvas selection (single-layer transforms are owned by TransformBox) ----
  const normFromPointer = useCallback((clientX: number, clientY: number) => {
    const el = canvasRef.current;
    if (!el) return { nx: 0.5, ny: 0.5 };
    const rect = el.getBoundingClientRect();
    return { nx: (clientX - rect.left) / rect.width, ny: (clientY - rect.top) / rect.height };
  }, []);

  // ---- transformable-layer plumbing ----
  const effectiveGuides = guidesOn ? guideSettings : GUIDES_OFF;

  /** Commit a TransformBox change back to the selected layer. */
  const onTransform = useCallback(
    (layer: PlaceableLayer, t: Transform) => {
      if (layer.kind === 'sketch') updateSketchEl(layer.id, { x: t.x, y: t.y, w: t.w, h: t.h, rotation: t.rotation });
      else if (layer.kind === 'highlighter') updateHighlighterEl(layer.id, { x: t.x, y: t.y, w: t.w, h: t.h, rotation: t.rotation });
      else if (layer.kind === 'sticker') updateStickerEl(layer.id, { x: t.x, y: t.y, w: t.w, h: t.h, rotation: t.rotation });
      else {
        // caption / dramatic: box centre → anchor; box width → uniform font scale.
        const g = textGrab.current;
        const ref = g && g.id === layer.id ? g : { sizeScale: layer.el.sizeScale, w: Math.max(1e-4, t.w) };
        const sizeScale = Math.max(0.08, ref.sizeScale * (t.w / Math.max(1e-4, ref.w)));
        const patch = { x: t.x + t.w / 2, y: t.y + t.h / 2, rotation: t.rotation, sizeScale };
        if (layer.kind === 'caption') updateCaptionEl(layer.id, patch);
        else updateDramaticEl(layer.id, patch);
      }
    },
    [updateSketchEl, updateHighlighterEl, updateStickerEl, updateCaptionEl, updateDramaticEl],
  );

  /**
   * Double-click to crop. A sticker under the pointer wins (its own crop mode);
   * otherwise the double-click belongs to the CLIP under the pointer.
   *
   * Clips add one behaviour stickers deliberately don't have: double-clicking a
   * clip that ALREADY carries a crop, while not currently cropping it, resets that
   * crop to the full source — a one-click "undo the crop". Otherwise it toggles
   * crop-adjust mode as a sticker does.
   */
  const onCanvasDoubleClick = useCallback(
    (e: { clientX: number; clientY: number }) => {
      if (editingRef.current) return;
      const c = compRef.current;
      if (!c) return;
      const { nx, ny } = normFromPointer(e.clientX, e.clientY);
      const hit = c.hitTestDraggable(nx, ny);
      const target = hit ?? (selectedLayer?.kind === 'sticker' ? selectedLayer.id : null);
      const layer = target ? layers.find((l) => l.id === target) : null;
      if (layer && layer.kind === 'sticker' && !layer.locked && !layer.hidden) {
        setSelectedAttachmentId(null);
        select({ layer: layer.id, crop: croppingId !== layer.id });
        return;
      }
      if (hit) return; // some other overlay owns this pixel — leave it alone

      const clip = clips.find((x) => x.id === (c.hitTestClip(nx, ny) ?? selectedClipId));
      if (!clip) return;
      setSelectedAttachmentId(null);
      const uncrop = cropClipId !== clip.id && hasUserCrop(clip); // one-click un-crop
      if (uncrop) uncropClip(clip);
      // A blank has no source to pick a region of; and if it was cropping, it's done.
      select({ clip: clip.id, crop: !isBlank(clip) && !uncrop && cropClipId !== clip.id });
    },
    [normFromPointer, layers, selectedLayer, clips, selectedClipId, croppingId, cropClipId, hasUserCrop, uncropClip],
  );

  // ---- export ----
  const cancelled = useRef(false);

  const doExport = useCallback(async () => {
    const c = compRef.current;
    if (!c || !mediaKind) return;
    if (typeof MediaRecorder === 'undefined') {
      say('This browser can’t export video.');
      return;
    }
    deselect();
    setEditingZoomBoth(false);
    setIsPlaying(false);
    setDownloadUrl(null);
    setStage('recording');
    setProgress(0);
    cancelled.current = false;
    try {
      const total = c.totalSec();
      const rec = await c.record((sec) => setProgress(Math.min(0.99, sec / Math.max(0.1, total))));
      if (cancelled.current) return;
      let outBlob: Blob = rec.blob;
      let ext = rec.mime.includes('mp4') ? 'mp4' : 'webm';
      let type = ext === 'mp4' ? 'video/mp4' : 'video/webm';
      if (ext !== 'mp4') {
        // Browser couldn't record H.264/MP4 natively (Firefox): transcode the
        // VP9/WebM once. When we DID record MP4 directly it's a single encode —
        // no generational loss — so we skip ffmpeg entirely.
        try {
          setStage('preparing');
          await ensureFFmpeg();
          if (cancelled.current) return;
          setStage('encoding');
          setProgress(0);
          outBlob = await transcodeToMp4(rec.blob, (p) => setProgress(p));
          if (cancelled.current) return;
          ext = 'mp4';
          type = 'video/mp4';
        } catch (err) {
          if (cancelled.current) return;
          console.error('MP4 transcode failed, falling back to WebM', err);
          say('It couldn’t be made into an MP4, so it’s a WebM instead.');
        }
      }
      const blob = new Blob([outBlob], { type });
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      setDownloadUrl(url);
      setDownloadName(`camera.${ext}`);
    } catch (err) {
      if (cancelled.current) return;
      console.error(err);
      say('It couldn’t be exported. Try again, or in another browser.');
    } finally {
      // Cancelling has done this already, and another may have been started since.
      if (!cancelled.current) setStage('idle');
    }
  }, [mediaKind, deselect]);

  const cancelExport = useCallback(() => {
    cancelled.current = true;
    compRef.current?.stop();
    setStage('idle');
  }, []);

  // ---- project persistence (lossless local autosave + JSON save/load) ----
  const hydratedRef = useRef(false);
  /** The same, for the screen: until then there may turn out to be a project. */
  const [hydrated, setHydrated] = useState(false);
  /** srcIds whose original blob is already persisted to IndexedDB (skip re-writes). */
  const persistedRef = useRef<Set<string>>(new Set());

  const currentSnapshot = useCallback(
    (): PersistSnapshot => ({
      version: 1,
      clips,
      layers,
      ratio,
      fillMode,
      boilPool,
      normalize,
      sfxEnabled,
      sfxVolume,
      imageDuration,
      grade: globalGrade,
      markers,
    }),
    [clips, layers, ratio, fillMode, boilPool, normalize, sfxEnabled, sfxVolume, imageDuration, globalGrade, markers],
  );

  const blobForSrc = useCallback(
    (srcId: string) => clipBlobs.current.get(srcId) ?? stickerBlobs.current.get(srcId) ?? musicBlobs.current.get(srcId),
    [],
  );

  /** Every referenced source as a MediaEntry (original blob, verbatim). */
  const collectMedia = useCallback((snapshot: PersistSnapshot): MediaEntry[] => {
    const out: MediaEntry[] = [];
    for (const srcId of referencedSrcIds(snapshot)) {
      const blob = blobForSrc(srcId);
      if (!blob) continue;
      const clip = snapshot.clips.find((c) => c.srcId === srcId);
      out.push({ srcId, name: clip?.name ?? 'sticker', type: blob.type || 'application/octet-stream', blob });
    }
    return out;
  }, [blobForSrc]);

  /** Rebuild the decoded <video>/<img> elements from stored blobs, then set state. */
  const applyLoadedProject = useCallback(async (loaded: LoadedProject) => {
    const bySrc = new Map(loaded.media.map((m) => [m.srcId, m]));
    const decodeVideo = (url: string, sticker: boolean) => {
      const v = document.createElement('video');
      v.src = url;
      v.playsInline = true;
      v.preload = 'auto';
      if (sticker) {
        v.muted = true;
        v.loop = true;
      } else {
        v.crossOrigin = 'anonymous';
      }
      return new Promise<HTMLVideoElement>((res) => {
        v.addEventListener('loadedmetadata', () => res(v), { once: true });
        v.addEventListener('error', () => res(v), { once: true });
      });
    };
    const decodeImage = (url: string) =>
      new Promise<HTMLImageElement>((res) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(img);
        img.src = url;
      });

    for (const clip of loaded.snapshot.clips) {
      const m = bySrc.get(clip.srcId);
      if (!m) continue;
      clipBlobs.current.set(clip.srcId, m.blob);
      const url = URL.createObjectURL(m.blob);
      objectUrls.current.push(url);
      clipMedia.current.set(clip.srcId, clip.kind === 'video' ? await decodeVideo(url, false) : await decodeImage(url));
    }
    for (const layer of loaded.snapshot.layers) {
      if (layer.kind !== 'sticker') continue;
      const m = bySrc.get(layer.el.srcId);
      if (!m) continue;
      stickerBlobs.current.set(layer.el.srcId, m.blob);
      const url = URL.createObjectURL(m.blob);
      objectUrls.current.push(url);
      stickerMedia.current.set(layer.el.srcId, layer.el.source === 'video' ? await decodeVideo(url, true) : await decodeImage(url));
    }
    for (const layer of loaded.snapshot.layers) {
      if (layer.kind !== 'music') continue;
      const m = bySrc.get(layer.el.srcId);
      if (!m) continue;
      musicBlobs.current.set(layer.el.srcId, m.blob);
      const url = URL.createObjectURL(m.blob);
      objectUrls.current.push(url);
      const a = new Audio();
      a.src = url;
      a.preload = 'auto';
      a.crossOrigin = 'anonymous';
      await new Promise<void>((res) => {
        a.addEventListener('loadedmetadata', () => res(), { once: true });
        a.addEventListener('error', () => res(), { once: true });
      });
      musicMedia.current.set(layer.el.srcId, a);
    }

    const s = loaded.snapshot;
    setClips(s.clips);
    setLayers(s.layers);
    setRatio(s.ratio);
    setFillMode(s.fillMode);
    setBoilPool(s.boilPool);
    setNormalize(s.normalize);
    setSfxEnabled(s.sfxEnabled);
    setSfxVolume(s.sfxVolume);
    setImageDuration(s.imageDuration);
    setGlobalGrade(s.grade ?? NEUTRAL_GRADE);
    setMarkers(s.markers ?? []);
    setSelectedMarkerId(null);
    select(NOTHING);
    setSelectedAttachmentId(null);
  }, []);

  // Restore an autosaved project once, on mount ("refresh doesn't lose work").
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await loadProject();
        if (!cancelled && loaded) {
          await applyLoadedProject(loaded);
          persistedRef.current = referencedSrcIds(loaded.snapshot);
        }
      } catch {
        /* IndexedDB unavailable (e.g. private mode) — start fresh. */
      } finally {
        hydratedRef.current = true;
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyLoadedProject]);

  // Debounced autosave: write the snapshot on every edit + newly-seen media once.
  // Drives the top-bar indicator: 'saving' while an edit is pending/writing,
  // 'saved' once the write lands.
  useEffect(() => {
    if (!hydratedRef.current || clips.length === 0) return;
    const snapshot = currentSnapshot();
    setSaveState('saving');
    const id = window.setTimeout(() => {
      void (async () => {
        try {
          await saveSnapshot(snapshot);
          const ids = referencedSrcIds(snapshot);
          for (const srcId of ids) {
            if (persistedRef.current.has(srcId)) continue;
            const blob = blobForSrc(srcId);
            if (!blob) continue;
            const clip = snapshot.clips.find((c) => c.srcId === srcId);
            await saveMedia({ srcId, name: clip?.name ?? 'sticker', type: blob.type || 'application/octet-stream', blob });
            persistedRef.current.add(srcId);
          }
          await pruneMedia(ids);
          for (const srcId of [...persistedRef.current]) if (!ids.has(srcId)) persistedRef.current.delete(srcId);
          setSaveState('saved');
        } catch {
          /* storage full / unavailable — drop back to idle rather than hang on "Saving…" */
          setSaveState('idle');
        }
      })();
    }, 800);
    return () => window.clearTimeout(id);
  }, [clips, layers, ratio, fillMode, boilPool, normalize, sfxEnabled, sfxVolume, imageDuration, markers, currentSnapshot, blobForSrc]);

  // Warn before leaving (close tab, reload, back/forward, typing a new URL)
  // while the debounced autosave still has an edit in flight — that write
  // hasn't landed in IndexedDB yet, so leaving now could drop it.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState !== 'saving') return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  const saveProjectFile = useCallback(async () => {
    const snapshot = currentSnapshot();
    try {
      const blob = await exportProjectJSON(snapshot, collectMedia(snapshot));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'project.fyrebolt.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      say('Project file saved, with everything it uses inside');
    } catch {
      say('The project file couldn’t be saved.');
    }
  }, [currentSnapshot, collectMedia]);

  const loadProjectFile = useCallback(
    async (file: File) => {
      try {
        const loaded = await importProjectJSON(file);
        await applyLoadedProject(loaded);
        persistedRef.current = new Set(); // force the loaded media to re-persist to IDB
      } catch {
        say('That isn’t a Camera project file.');
      }
    },
    [applyLoadedProject],
  );

  /** Dropped anywhere: photos and videos become clips, a project file opens. */
  const veil = useFileDrop((files) => {
    if (libraryOpen || exporting) return; // the library takes its own
    const media = files.filter((f) => f.type.startsWith('image') || f.type.startsWith('video'));
    const saved = files.find((f) => f.type === 'application/json' || f.name.toLowerCase().endsWith('.json'));
    if (media.length > 0) void onFiles(media);
    else if (saved) void loadProjectFile(saved);
    else say('Drop a photo, a video or a project file.');
  }, 'Drop to add to your video');

  /** Puts all of this away and starts another. One undo brings it all back. */
  const startOver = useCallback(() => {
    sealDiscrete();
    haltTransport();
    deselect();
    setClips([]);
    setLayers([]);
    setMarkers([]);
    setGlobalGrade(NEUTRAL_GRADE);
    setCurrentSec(0);
    setDownloadUrl(null);
    setTimelineZoom(1);
    setSaveState('idle');
    persistedRef.current = new Set();
    void clearProject().catch(() => {});
  }, [sealDiscrete, haltTransport, deselect]);

  // The draggable crop rect — withheld while the zoom track is locked or hidden.
  const selectedZoomRect =
    editingZoom && selectedLayer?.kind === 'zoom' && !selectedLayer.locked && !selectedLayer.hidden
      ? selectedLayer.keyframes.find((k) => k.id === selectedZoomKfId)?.rect ?? null
      : null;

  // Measured placement boxes for every placeable layer (pure — no compositor ref).
  // Hidden layers are excluded (nothing is on screen to point at); locked ones stay
  // in, so they still serve as snap targets for the layers you can move.
  const placeableBoxes = useMemo(() => {
    const m: Record<string, Box> = {};
    for (const l of layers) {
      if (!isPlaceable(l) || l.hidden) continue;
      const b = measurePlaceableBox(l, out, currentSec);
      if (b) m[l.id] = b;
    }
    return m;
  }, [layers, out, currentSec]);
  const selBox = selectedLayer && isPlaceable(selectedLayer) ? placeableBoxes[selectedLayer.id] ?? null : null;

  // A clip is a transformable object too, so it gets the same treatment: its box
  // drives its transform widget and serves as a snap target for everything else.
  // Only clips LIVE at the cursor count — an off-screen clip must not throw guides.
  const clipBoxes = useMemo(() => {
    const m: Record<string, Transform> = {};
    for (const c of clips) m[c.id] = placementOf(c).transform;
    return m;
  }, [clips, placementOf]);
  const selClipPlacement = selectedClip ? placementOf(selectedClip) : null;
  const liveClipIds = useMemo(
    () =>
      new Set(
        clipExtents
          // The very end still shows the last one.
          .filter((e) => currentSec >= e.start && (currentSec < e.end || e.end >= timelineDuration))
          .map((e) => e.id),
      ),
    [clipExtents, currentSec, timelineDuration],
  );

  const otherBoxes = useMemo(() => {
    const boxes: Box[] = [];
    for (const [id, b] of Object.entries(placeableBoxes)) if (id !== selectedLayerId) boxes.push(b);
    for (const [id, b] of Object.entries(clipBoxes)) {
      if (id === selectedClipId || !liveClipIds.has(id)) continue;
      // A clip still filling the whole frame is the frame border, which `border`
      // snapping already provides — skip it rather than duplicate the lines.
      if (b.x === 0 && b.y === 0 && b.w === 1 && b.h === 1) continue;
      boxes.push({ x: b.x, y: b.y, w: b.w, h: b.h });
    }
    return boxes;
  }, [placeableBoxes, selectedLayerId, clipBoxes, selectedClipId, liveClipIds]);

  /** Locked layer ids — a set, because the pointer paths test membership per event. */
  const lockedIds = useMemo(() => new Set(layers.filter((l) => l.locked).map((l) => l.id)), [layers]);

  // Effective group selection: the raw group only counts when it still holds the
  // primary and has >1 member; otherwise selection is just the primary layer.
  // Locked members drop out, so a group move never drags a protected layer.
  const groupSel = useMemo(() => {
    if (selectedLayerId && groupIds.length > 1 && groupIds.includes(selectedLayerId)) {
      return groupIds.filter((id) => placeableBoxes[id] && !lockedIds.has(id));
    }
    return selectedLayerId ? [selectedLayerId] : [];
  }, [groupIds, selectedLayerId, placeableBoxes, lockedIds]);
  const isGroup = groupSel.length > 1;

  /** Union box of the group selection (output-normalised), for its outline. */
  const groupBox = useMemo(() => {
    if (!isGroup) return null;
    let x0 = 1;
    let y0 = 1;
    let x1 = 0;
    let y1 = 0;
    for (const id of groupSel) {
      const b = placeableBoxes[id];
      if (!b) continue;
      x0 = Math.min(x0, b.x);
      y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w);
      y1 = Math.max(y1, b.y + b.h);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [isGroup, groupSel, placeableBoxes]);

  /** Select the one layer that was pressed. */
  const pickOnCanvas = useCallback((id: string) => {
    select({ layer: id });
    setSelectedAttachmentId(null);
    setGroupIds([id]);
  }, []);

  // ---- canvas pointer: select, shift-select, marquee, and group move ----
  const onCanvasPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (editingRef.current) return; // zoom-rect editor owns the canvas
      const c = compRef.current;
      if (!c) return;
      const { nx, ny } = normFromPointer(e.clientX, e.clientY);
      const hit = c.hitTestDraggable(nx, ny);
      const capture = () => {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      };

      if (e.shiftKey) {
        // Toggle a layer in/out of the group selection.
        if (!hit) return;
        setSelectedAttachmentId(null);
        const base =
          selectedLayerId && groupIds.includes(selectedLayerId)
            ? groupIds
            : selectedLayerId
              ? [selectedLayerId]
              : [];
        const next = base.includes(hit) ? base.filter((id) => id !== hit) : [...base, hit];
        setGroupIds(next);
        select({ layer: next[next.length - 1] ?? null });
        return;
      }

      if (!hit) {
        // Empty canvas: begin a marquee drag-select.
        select({ layer: null });
        setSelectedAttachmentId(null);
        setGroupIds([]);
        marqueeStart.current = { x: nx, y: ny };
        setMarquee({ x: nx, y: ny, w: 0, h: 0 });
        capture();
        return;
      }

      // Click on a member of the current group → start moving the whole group.
      if (isGroup && groupSel.includes(hit)) {
        const items = groupSel
          .map((id) => {
            const b = placeableBoxes[id];
            const layer = layers.find((l) => l.id === id);
            if (!b || !isPlaceable(layer)) return null;
            // Anchor each layer by its stored position (box top-left for boxes,
            // centre for text) so relative arrangement is preserved.
            return layer.kind === 'caption' || layer.kind === 'dramatic'
              ? { id, x: layer.el.x, y: layer.el.y }
              : { id, x: b.x, y: b.y };
          })
          .filter((v): v is { id: string; x: number; y: number } => !!v);
        groupDrag.current = { startN: { x: nx, y: ny }, items };
        capture();
        return;
      }

      pickOnCanvas(hit);
    },
    [normFromPointer, selectedLayerId, groupIds, isGroup, groupSel, placeableBoxes, layers, pickOnCanvas],
  );

  const onCanvasPointerMove = useCallback(
    (e: ReactPointerEvent) => {
      if (e.buttons === 0) return;
      const { nx, ny } = normFromPointer(e.clientX, e.clientY);

      if (marqueeStart.current) {
        const s = marqueeStart.current;
        setMarquee({ x: Math.min(s.x, nx), y: Math.min(s.y, ny), w: Math.abs(nx - s.x), h: Math.abs(ny - s.y) });
        return;
      }

      const gd = groupDrag.current;
      if (gd) {
        let dx = nx - gd.startN.x;
        let dy = ny - gd.startN.y;
        if (groupBox && effectiveGuides) {
          const moved: Box = { x: groupBox.x + dx, y: groupBox.y + dy, w: groupBox.w, h: groupBox.h };
          const r = snapMove(moved, { settings: effectiveGuides, others: otherBoxes, cursor: { x: nx, y: ny } });
          dx = r.box.x - groupBox.x;
          dy = r.box.y - groupBox.y;
          setGuideLines(r.guides);
        }
        for (const it of gd.items) {
          const layer = layers.find((l) => l.id === it.id);
          if (!isPlaceable(layer)) continue;
          const pos = { x: it.x + dx, y: it.y + dy };
          if (layer.kind === 'sketch') updateSketchEl(it.id, pos);
          else if (layer.kind === 'highlighter') updateHighlighterEl(it.id, pos);
          else if (layer.kind === 'sticker') updateStickerEl(it.id, pos);
          else if (layer.kind === 'caption') updateCaptionEl(it.id, pos);
          else updateDramaticEl(it.id, pos);
        }
      }
    },
    [normFromPointer, groupBox, effectiveGuides, otherBoxes, layers, updateSketchEl, updateHighlighterEl, updateStickerEl, updateCaptionEl, updateDramaticEl],
  );

  const onCanvasPointerUp = useCallback(
    (e: ReactPointerEvent) => {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      if (marqueeStart.current && marquee && Math.max(marquee.w, marquee.h) < 0.012) {
        // Not a drag after all, but a click: on the clip that is showing there.
        const id = compRef.current?.hitTestClip(marquee.x, marquee.y);
        if (id) select({ clip: id });
        else deselect();
      } else if (marqueeStart.current && marquee) {
        // Commit the marquee: select every UNLOCKED placeable box it intersects.
        const m = marquee;
        const hit: string[] = [];
        for (const [id, b] of Object.entries(placeableBoxes)) {
          if (lockedIds.has(id)) continue;
          if (b.x < m.x + m.w && b.x + b.w > m.x && b.y < m.y + m.h && b.y + b.h > m.y) hit.push(id);
        }
        setGroupIds(hit);
        select({ layer: hit[hit.length - 1] ?? null });
      }
      marqueeStart.current = null;
      groupDrag.current = null;
      setMarquee(null);
      setGuideLines([]);
    },
    [marquee, placeableBoxes, lockedIds, deselect],
  );

  // ---- layout ----
  const [size, setSize] = useState({ w: 1111, h: 770 });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, []);
  /** Room for the settings beside everything else, rather than on top of it. */
  const roomy = size.w >= 820;
  const showSettings = inspecting ?? roomy;
  const tallest = Math.max(TIMELINE_MIN, size.h - Math.min(PICTURE_MIN, size.h * 0.4));
  const deck = Math.max(TIMELINE_MIN, Math.min(timelineHeight ?? Math.min(236, size.h * 0.3), tallest));

  const started = clips.length > 0;
  const cutAt = selectedBoundary !== null && selectedBoundary > 0 && selectedBoundary < clips.length ? selectedBoundary : null;
  /** The kinds there can't be a second copy of. */
  const oneOnly = (l: Layer) => l.kind === 'zoom' || l.kind === 'timemachine' || l.kind === 'music';

  const addClip = (from: AddClip) => {
    if (from === 'file') clipInput.current?.click();
    else if (from === 'library') setLibraryOpen('clip');
    else addBlankClip();
  };
  const askToDelete = layers.find((l) => l.id === confirmDeleteId);
  const clipAt = selectedClip ? clips.indexOf(selectedClip) : -1;

  const guideItem = (g: { key: keyof GuideSettings; label: string }) => (
    <MenuItem
      key={g.key}
      checked={guideSettings[g.key]}
      disabled={!guidesOn}
      onSelect={() => setGuideSettings((s) => ({ ...s, [g.key]: !s[g.key] }))}
    >
      {g.label}
    </MenuItem>
  );

  const clipTabs = CLIP_TABS.filter(
    (t) => t.value === 'clip' || selectedClip?.kind === 'video' || (t.value === 'color' && selectedClip?.kind === 'image'),
  );
  const tab = clipTabs.some((t) => t.value === clipTab) ? clipTab : 'clip';

  return (
    <div
      className="cam"
      ref={root}
      data-roomy={roomy || undefined}
      data-started={started || undefined}
      data-settings={(started && showSettings) || undefined}
      style={{ '--deck': `${deck}px` } as CSSProperties}
    >
      <header className="cam-nav">
        <div>
          {(started || history.canUndo || history.canRedo) && (
            <>
              <button
                className="cam-tool"
                title={`Undo (${shortcut('Z')})`}
                aria-label="Undo"
                disabled={!history.canUndo || exporting}
                onClick={undo}
              >
                <Glyph name="undo-2" size={21} weight={2.1} />
              </button>
              <button
                className="cam-tool"
                title={`Redo (${shortcut('Z', true)})`}
                aria-label="Redo"
                disabled={!history.canRedo || exporting}
                onClick={redo}
              >
                <Glyph name="redo-2" size={21} weight={2.1} />
              </button>
            </>
          )}
        </div>
        <div className="cam-title">
          <Menu
            className="cam-name"
            label={
              <>
                Camera
                <Glyph name="chevron-down" size={14} weight={2.8} />
              </>
            }
          >
            <MenuGroup>
              <MenuItem icon="clapperboard" disabled={!started || exporting} onSelect={() => setStartingOver(true)}>
                New Video…
              </MenuItem>
              <MenuItem icon="folder-open" disabled={exporting} onSelect={() => projectInput.current?.click()}>
                Open Project File…
              </MenuItem>
              <MenuItem icon="download" disabled={!started || exporting} onSelect={() => void saveProjectFile()}>
                Save Project File
              </MenuItem>
              <MenuItem icon="library-big" disabled={exporting} onSelect={() => setLibraryOpen('clip')}>
                Library…
              </MenuItem>
            </MenuGroup>
            <MenuGroup>
              <MenuItem
                icon="search"
                hint={shortcut('F')}
                disabled={captionsForFind.length === 0 || exporting}
                onSelect={() => setFindOpen(true)}
              >
                Find and Replace
              </MenuItem>
              <MenuItem icon="keyboard" hint="/" onSelect={() => setHelpOpen(true)}>
                Keyboard and Gestures
              </MenuItem>
            </MenuGroup>
            <MenuGroup>
              <MenuItem icon={expanded ? 'minimize' : 'maximize'} onSelect={() => setFullScreen(!expanded)}>
                {expanded ? 'Exit Full Screen' : 'Full Screen'}
              </MenuItem>
              <MenuItem icon="film" disabled={exporting} href="/video-classic/">
                Camera Classic
              </MenuItem>
            </MenuGroup>
          </Menu>
          <small aria-live="polite">
            {started && (saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : '')}
          </small>
        </div>
        <div>
          {started && (
            <>
              <AddMenu
                disabled={exporting}
                only={(kind) => (kind === 'timemachine' && mediaKind !== 'video' ? 'Video only' : undefined)}
                onAdd={addLayer}
                onAddClip={addClip}
              />
              <button
                className="cam-tool"
                title={showSettings ? 'Hide Settings' : 'Show Settings'}
                aria-label="Settings"
                aria-expanded={showSettings}
                disabled={exporting}
                onClick={() => setInspecting(!showSettings)}
              >
                <Glyph name="sliders-horizontal" size={21} weight={2.1} />
              </button>
              <Button variant="primary" disabled={exporting} onClick={() => void doExport()}>
                Export
              </Button>
            </>
          )}
        </div>
      </header>

      {/* ---- The picture ---- */}
      <section
        className="cam-viewer"
        aria-label="Preview"
        inert={!started || exporting}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) deselect();
        }}
      >
        <div
          className="cam-frame"
          style={{ '--ar': (out.w / Math.max(1, out.h)).toFixed(4) } as CSSProperties}
          onDoubleClick={onCanvasDoubleClick}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerUp}
            width={1080}
            height={1920}
          />

          {/* What platforms put on top of a 9:16 video, while something is being placed. */}
          {showSafeZones && ratio === '9:16' && isPlaceable(selectedLayer) && !isPlaying && (
            <div className="cam-safe">
              <i />
            </div>
          )}

          {selectedZoomRect && srcDims.w > 0 && (
            <ZoomRectEditor
              rect={selectedZoomRect}
              srcW={srcDims.w}
              srcH={srcDims.h}
              out={out}
              settings={effectiveGuides}
              onChange={onZoomRectChange}
            />
          )}

          {isGroup && groupBox && !isPlaying && <div className="cam-group" style={inFrame(groupBox)} />}
          {marquee && <div className="cam-marquee" style={inFrame(marquee)} />}

          {croppingId && selectedLayer?.kind === 'sticker' && (
            <CropEditor
              el={selectedLayer.el}
              media={stickerMedia.current.get(selectedLayer.el.srcId)}
              onChange={(patch) => updateStickerEl(selectedLayer.id, patch)}
            />
          )}
          {cropClipId && selectedClip && selClipPlacement && (
            <CropEditor
              el={{ ...selClipPlacement.transform, crop: selClipPlacement.crop }}
              media={clipMedia.current.get(selectedClip.srcId)}
              onChange={(patch) => onClipCrop(selectedClip, patch)}
            />
          )}

          {/* A clip has the same handles every layer does. Its shape is kept, so that
              the box is always just what is drawn inside it. */}
          {!editingZoom &&
            !isPlaying &&
            !cropClipId &&
            srcDims.w > 0 &&
            selectedClip &&
            selClipPlacement &&
            liveClipIds.has(selectedClip.id) &&
            (() => {
              const clip = selectedClip;
              const t = selClipPlacement.transform;
              return (
                <TransformBox
                  transform={t}
                  resize="locked"
                  lockedAspectPx={(t.w * out.w) / Math.max(1e-4, t.h * out.h)}
                  out={out}
                  settings={effectiveGuides}
                  others={otherBoxes}
                  onPress={(e) => {
                    // Something in front of it was what was meant.
                    const { nx, ny } = normFromPointer(e.clientX, e.clientY);
                    const id = compRef.current?.hitTestDraggable(nx, ny);
                    if (id) pickOnCanvas(id);
                    return !!id;
                  }}
                  onChange={(nt) => onClipTransform(clip, nt)}
                  onGuides={setGuideLines}
                />
              );
            })()}

          {/* None for a layer that is hidden (there is nothing to line up) or locked
              (moving it is all they do). */}
          {!editingZoom &&
            !isPlaying &&
            !isGroup &&
            !croppingId &&
            srcDims.w > 0 &&
            isPlaceable(selectedLayer) &&
            !selectedLayer.hidden &&
            !selectedLayer.locked &&
            onScreen(selectedLayer, currentSec) &&
            selBox &&
            !(selectedLayer.kind === 'sketch' && selectedLayer.el.strokes.length === 0) &&
            (() => {
              const sel: PlaceableLayer = selectedLayer;
              const box = selBox;
              const t: Transform = { ...box, rotation: sel.el.rotation };
              const locked = sel.kind !== 'highlighter';
              let lockedAspectPx: number | undefined;
              if (sel.kind === 'sketch') lockedAspectPx = sel.el.padAspect;
              else if (locked) lockedAspectPx = (box.w * out.w) / Math.max(1e-4, box.h * out.h);
              return (
                <TransformBox
                  transform={t}
                  resize={locked ? 'locked' : 'free'}
                  pad={sel.kind === 'caption' || sel.kind === 'dramatic' ? 6 : 0}
                  lockedAspectPx={lockedAspectPx}
                  out={out}
                  settings={effectiveGuides}
                  others={otherBoxes}
                  onGrab={() => {
                    if (sel.kind === 'caption' || sel.kind === 'dramatic') {
                      textGrab.current = { id: sel.id, sizeScale: sel.el.sizeScale, w: box.w };
                    }
                  }}
                  onChange={(nt) => onTransform(sel, nt)}
                  onGuides={setGuideLines}
                />
              );
            })()}

          {guideLines.map((g, i) => (
            <i
              key={i}
              className="cam-guide"
              data-axis={g.axis}
              style={{ [g.axis === 'x' ? 'left' : 'top']: `${g.at * 100}%` }}
            />
          ))}
        </div>

        {(editingZoom || selection.crop) && (
          <div className="cam-mode">
            {editingZoom ? 'It zooms in on what is in the box' : 'Drag the corners to crop'}
            <Button variant="primary" onClick={() => (editingZoom ? clearZoomEdit() : select({ crop: false }))}>
              Done
            </Button>
          </div>
        )}
      </section>

      {/* ---- The timeline ---- */}
      <section className="cam-deck" aria-label="Timeline">
        <div className="cam-desk" inert={!started || exporting}>
          <Divider height={deck} onHeight={(px) => setTimelineHeight(Math.max(TIMELINE_MIN, Math.min(tallest, px)))} />
          <div className="cam-tools">
            <div>
              <button className="cam-tool" title="Split (S)" aria-label="Split" onClick={splitAtPlayhead}>
                <Glyph name="scissors" size={19} weight={2.1} />
              </button>
              <button
                className="cam-tool"
                title={`Duplicate (${shortcut('D')})`}
                aria-label="Duplicate"
                disabled={!selectedClip && (!selectedLayer || oneOnly(selectedLayer))}
                onClick={duplicateSelected}
              >
                <Glyph name="copy" size={18} weight={2.1} />
              </button>
              <button
                className="cam-tool"
                title="Delete (⌫)"
                aria-label="Delete"
                disabled={!selectedClip && !selectedLayer && (cutAt === null || transitionAt(clips, cutAt).kind === 'cut')}
                onClick={deleteSelected}
              >
                <Glyph name="trash-2" size={19} weight={2} />
              </button>
            </div>
            <div className="cam-play">
              <time>{clockTenths(currentSec)}</time>
              <button className="cam-tool" title="Back to the start" aria-label="Play from the start" onClick={playFromStart}>
                <Glyph name="skip-back" size={18} filled />
              </button>
              <button className="cam-tool" title="Space" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlay}>
                <Glyph name={isPlaying ? 'pause' : 'play'} size={25} filled />
              </button>
              <time>{clockTenths(timelineDuration)}</time>
            </div>
            <div>
              <Menu
                className="cam-tool"
                title="Guides"
                label={<Glyph name="magnet" size={18} weight={2.1} />}
              >
                <MenuItem checked={guidesOn} onSelect={() => setGuidesOn((v) => !v)}>
                  Guides and Snapping
                </MenuItem>
                <MenuItem checked={showSafeZones} onSelect={() => setShowSafeZones((v) => !v)}>
                  Safe Zones
                </MenuItem>
                <MenuGroup title="On the picture, line up with">
                  {GUIDE_TOGGLES.map(guideItem)}
                </MenuGroup>
                <MenuGroup title="On the timeline, line up with">
                  {TIME_GUIDE_TOGGLES.map(guideItem)}
                </MenuGroup>
              </Menu>
              <label className="cam-zoom" title={`Zoom the timeline (${COMMAND} and scroll)`}>
                <Glyph name="zoom-out" size={15} />
                <Track
                  min={0}
                  max={1}
                  step={0.01}
                  value={Math.log(timelineZoom) / Math.log(MAX_ZOOM)}
                  aria-label="Timeline zoom"
                  aria-valuetext={`${timelineZoom.toFixed(1)}×`}
                  onChange={(e) => setTimelineZoom(MAX_ZOOM ** Number(e.target.value))}
                />
                <Glyph name="zoom-in" size={15} />
              </label>
            </div>
          </div>
          {started && (
            <ProjectTimeline
              duration={timelineDuration}
              layers={displayLayers}
              currentSec={currentSec}
              zoom={timelineZoom}
              onZoom={setTimelineZoom}
              selectedLayerId={selectedLayerId}
              selectedAttachmentId={selectedAttachmentId}
              selectedZoomKfId={selectedZoomKfId}
              selectedSpeedIdx={selectedSpeedIdx}
              clipExtents={clipExtents}
              clipEdges={clipEdges}
              clipsPinned={clips.some((c) => c.baseStart !== undefined)}
              selectedClipId={selectedClipId}
              selectedCut={selectedBoundary}
              addClip={
                <Menu className="cam-tool" title="Add a clip" label={<Glyph name="plus" size={20} weight={2.4} />}>
                  <MenuItem icon="image-plus" onSelect={() => addClip('file')}>
                    Photo or Video
                  </MenuItem>
                  <MenuItem icon="library-big" onSelect={() => addClip('library')}>
                    From Library
                  </MenuItem>
                  <MenuItem icon="square" onSelect={() => addClip('blank')}>
                    Blank Clip
                  </MenuItem>
                </Menu>
              }
              getClipBlob={getClipBlob}
              getMusicBlob={getMusicBlob}
              onSelectClip={selectClip}
              onMoveClip={moveClipToOutput}
              onTrimClip={trimClip}
              onReorderClip={reorderClip}
              onSelectCut={selectCut}
              onCutLength={setTransitionDur}
              markers={markers}
              selectedMarkerId={selectedMarkerId}
              onSelectMarker={selectMarker}
              onMoveMarker={moveMarker}
              onRemoveMarker={removeMarker}
              onAddMarkerAt={addMarkerAt}
              guideSettings={effectiveGuides}
              onScrub={onScrub}
              onSelectLayer={selectLayer}
              onEditCaption={updateCaptionEl}
              onSelectAttachment={selectAttachment}
              onEditAttachment={updateAttachment}
              onEditBanner={updateBanner}
              onSelectZoomKf={selectZoomKf}
              onEditZoomKf={updateZoomKf}
              onSelectSpeedPoint={selectSpeedPoint}
              onAddSpeedPoint={addSpeedPoint}
              onMoveSpeedPoint={moveSpeedPoint}
              onRemoveSpeedPoint={removeSpeedPoint}
              onEditSketch={updateSketchEl}
              onEditHighlighter={updateHighlighterEl}
              onEditDramatic={updateDramaticEl}
              onEditSticker={updateStickerEl}
              onEditMusic={updateMusicEl}
            />
          )}
        </div>
        <ExportCard
          stage={stage}
          progress={progress}
          url={downloadUrl}
          name={downloadName}
          onCancel={cancelExport}
          onDone={() => setDownloadUrl(null)}
        />
      </section>

      {/* ---- The settings: of whatever is selected, or else of the project ---- */}
      <aside className="cam-side" aria-label="Settings" inert={!started || !showSettings || exporting}>
        {selectedLayer ? (
          <>
            <InspectorHead
              key={selectedLayer.id}
              title={layerLabel(selectedLayer)}
              glyph={kindOf(selectedLayer).glyph}
              tint={kindOf(selectedLayer).tint}
              onBack={deselect}
              onRename={canRename(selectedLayer) ? (name) => renameLayer(selectedLayer.id, name) : undefined}
              menu={
                <>
                  <MenuItem
                    icon="copy"
                    hint={shortcut('D')}
                    disabled={oneOnly(selectedLayer)}
                    onSelect={() => duplicateLayer(selectedLayer.id)}
                  >
                    Duplicate
                  </MenuItem>
                  <MenuItem
                    icon={selectedLayer.hidden ? 'eye' : 'eye-off'}
                    onSelect={() => toggleLayerFlag(selectedLayer.id, 'hidden')}
                  >
                    {selectedLayer.hidden ? 'Show' : 'Hide'}
                  </MenuItem>
                  <MenuItem
                    icon={selectedLayer.locked ? 'lock-open' : 'lock'}
                    onSelect={() => toggleLayerFlag(selectedLayer.id, 'locked')}
                  >
                    {selectedLayer.locked ? 'Unlock' : 'Lock'}
                  </MenuItem>
                  {!oneOnly(selectedLayer) && !selectedLayer.locked && (
                    <MenuGroup>
                      <MenuItem icon="arrow-up" onSelect={() => moveLayer(selectedLayer.id, 1)}>
                        Bring Forward
                      </MenuItem>
                      <MenuItem icon="arrow-down" onSelect={() => moveLayer(selectedLayer.id, -1)}>
                        Send Backward
                      </MenuItem>
                    </MenuGroup>
                  )}
                  <MenuGroup>
                    <MenuItem
                      icon="trash-2"
                      hint="⌫"
                      danger
                      disabled={selectedLayer.locked}
                      onSelect={() => requestDelete(selectedLayer.id)}
                    >
                      Delete
                    </MenuItem>
                  </MenuGroup>
                </>
              }
            />
            <Scroll className="cam-scroll" key={`layer ${selectedLayer.id}`}>
              {selectedLayer.hidden && (
                <Flag glyph="eye-off" undo="Show" onUndo={() => toggleLayerFlag(selectedLayer.id, 'hidden')}>
                  Hidden, so it isn’t in the video
                </Flag>
              )}
              {selectedLayer.locked && (
                <Flag glyph="lock" undo="Unlock" onUndo={() => toggleLayerFlag(selectedLayer.id, 'locked')}>
                  Locked where it is
                </Flag>
              )}
              {selectedLayer.kind === 'caption' && (
                <CaptionPanel
                  layer={selectedLayer as CaptionLayer}
                  duration={timelineDuration}
                  selectedAttachmentId={selectedAttachmentId}
                  onEdit={(patch) => updateCaptionEl(selectedLayer.id, patch)}
                  onAddAttachment={(type) => addAttachment(selectedLayer.id, type)}
                  onSelectAttachment={(attId) => selectAttachment(selectedLayer.id, attId)}
                  onEditAttachment={(attId, patch) => updateAttachment(selectedLayer.id, attId, patch)}
                  onRemoveAttachment={(attId) => removeAttachment(selectedLayer.id, attId)}
                />
              )}
              {selectedLayer.kind === 'banner' && (
                <BannerPanel
                  layer={selectedLayer as BannerLayer}
                  duration={timelineDuration}
                  conflict={bannerConflict}
                  onEdit={(patch) => updateBanner(selectedLayer.id, patch)}
                  onEditStyle={(patch) => updateBannerStyle(selectedLayer.id, patch)}
                />
              )}
              {selectedLayer.kind === 'zoom' && (
                <ZoomPanel
                  layer={selectedLayer as ZoomLayer}
                  duration={timelineDuration}
                  ratio={ratio}
                  srcDims={srcDims}
                  selectedKfId={selectedZoomKfId}
                  onAddKeyframe={addZoomKeyframe}
                  onSelectKf={(kfId) => selectZoomKf(selectedLayer.id, kfId)}
                  onEditKf={(kfId, patch) => updateZoomKf(selectedLayer.id, kfId, patch)}
                  onRemoveKf={(kfId) => removeZoomKf(selectedLayer.id, kfId)}
                />
              )}
              {selectedLayer.kind === 'timemachine' && (
                <TimeMachinePanel
                  layer={selectedLayer as TimeMachineLayer}
                  selectedIdx={selectedSpeedIdx}
                  onAddRegion={addSpeedRegion}
                  onSetPointSpeed={setSpeedPointSpeed}
                  onRemovePoint={(idx) => removeSpeedPoint(selectedLayer.id, idx)}
                  onClear={clearSpeedCurve}
                  onEditLayer={(patch) => updateTimeMachine(selectedLayer.id, patch)}
                />
              )}
              {selectedLayer.kind === 'sketch' && (
                <SketchPanel
                  layer={selectedLayer as SketchLayer}
                  pen={pen}
                  onPen={(patch) => setPen((p) => ({ ...p, ...patch }))}
                  onCommitStroke={(s) => commitSketchStroke(selectedLayer.id, s)}
                  onUndoStroke={() => undoSketchStroke(selectedLayer.id)}
                  onClearStrokes={() => clearSketchStrokes(selectedLayer.id)}
                  onEdit={(patch) => updateSketchEl(selectedLayer.id, patch)}
                />
              )}
              {selectedLayer.kind === 'highlighter' && (
                <HighlighterPanel
                  layer={selectedLayer as HighlighterLayer}
                  duration={timelineDuration}
                  onEdit={(patch) => updateHighlighterEl(selectedLayer.id, patch)}
                />
              )}
              {selectedLayer.kind === 'dramatic' && (
                <DramaticPanel
                  layer={selectedLayer as DramaticLayer}
                  duration={timelineDuration}
                  onEdit={(patch) => updateDramaticEl(selectedLayer.id, patch)}
                />
              )}
              {selectedLayer.kind === 'sticker' && (
                <StickerPanel
                  layer={selectedLayer as StickerLayer}
                  duration={timelineDuration}
                  cropping={croppingId === selectedLayer.id}
                  onEdit={(patch) => updateStickerEl(selectedLayer.id, patch)}
                  onToggleCrop={() => select({ crop: !selection.crop })}
                />
              )}
              {selectedLayer.kind === 'music' && (
                <MusicPanel
                  key={selectedLayer.id}
                  el={selectedLayer.el}
                  onEdit={(patch, discrete) => {
                    if (discrete) sealDiscrete();
                    updateMusicEl(selectedLayer.id, patch);
                  }}
                />
              )}
            </Scroll>
          </>
        ) : selectedClip ? (
          <>
            <InspectorHead
              title={selectedClip.name}
              glyph={clipGlyph(selectedClip.kind)}
              tint="media"
              onBack={deselect}
              menu={
                <>
                  <MenuItem icon="copy" hint={shortcut('D')} onSelect={() => duplicateClip(selectedClip.id)}>
                    Duplicate
                  </MenuItem>
                  <MenuItem icon="clipboard" hint={shortcut('C')} onSelect={() => copyClip(selectedClip.id)}>
                    Copy
                  </MenuItem>
                  {clips.length > 1 && (
                    <MenuGroup>
                      <MenuItem
                        icon="arrow-left"
                        disabled={clipAt <= 0}
                        onSelect={() => reorderClip(clipAt, clipAt - 1)}
                      >
                        Move Earlier
                      </MenuItem>
                      <MenuItem
                        icon="arrow-right"
                        disabled={clipAt >= clips.length - 1}
                        onSelect={() => reorderClip(clipAt, clipAt + 1)}
                      >
                        Move Later
                      </MenuItem>
                    </MenuGroup>
                  )}
                  <MenuGroup>
                    <MenuItem icon="trash-2" hint="⌫" danger onSelect={() => removeClip(selectedClip.id)}>
                      Delete
                    </MenuItem>
                  </MenuGroup>
                </>
              }
            />
            {clipTabs.length > 1 && (
              <div className="cam-tabs">
                <Segmented options={clipTabs} value={tab} onChange={setClipTab} />
              </div>
            )}
            <Scroll className="cam-scroll" key={`${tab} ${selectedClip.id}`}>
              {tab === 'clip' && isStill(selectedClip) && (
                <Section>
                  <Slider
                    label="On screen for"
                    exact="s"
                    min={MIN_CLIP_LEN}
                    max={Math.max(20, Math.ceil(clipLen(selectedClip)))}
                    step={0.1}
                    value={clipLen(selectedClip)}
                    onChange={(sec) => {
                      if (selectedClip.kind === 'image') setImageDuration(sec);
                      trimClip(selectedClip.id, { out: sec });
                    }}
                  />
                </Section>
              )}
              {tab === 'clip' && selectedClip.kind === 'video' && !isFrozen(selectedClip) && (
                <Section title="Trim">
                  <NumberField
                    label="Starts at"
                    min={0}
                    max={round2(selectedClip.out - MIN_CLIP_LEN)}
                    step={0.1}
                    value={round2(selectedClip.in)}
                    onChange={(sec) => trimClip(selectedClip.id, { in: sec })}
                  />
                  <NumberField
                    label="Ends at"
                    min={round2(selectedClip.in + MIN_CLIP_LEN)}
                    max={round2(selectedClip.srcDuration)}
                    step={0.1}
                    value={round2(selectedClip.out)}
                    onChange={(sec) => trimClip(selectedClip.id, { out: sec })}
                  />
                </Section>
              )}
              {tab === 'clip' && (
                <ClipPlacementPanel
                  clip={selectedClip}
                  cropping={cropClipId === selectedClip.id}
                  placed={selectedClip.transform !== undefined || selectedClip.crop !== undefined}
                  cropped={hasUserCrop(selectedClip)}
                  blank={isBlank(selectedClip)}
                  pinned={clips.some((c) => c.baseStart !== undefined)}
                  start={clipStarts[clipAt] ?? 0}
                  length={clipLen(selectedClip)}
                  baseDuration={duration}
                  zIndex={clipZOrder.indexOf(selectedClip.id) + 1}
                  clipCount={clips.length}
                  onMove={(t) => moveClipTo(selectedClip.id, t)}
                  onMoveZ={(dir) => moveClipZ(selectedClip.id, dir)}
                  onReflow={reflowClips}
                  onToggleCrop={() => select({ crop: !selection.crop })}
                  onUncrop={() => uncropClip(selectedClip)}
                  onReset={() => resetClipPlacement(selectedClip.id)}
                />
              )}
              {tab === 'speed' && (
                <ClipSpeedPanel
                  clip={selectedClip}
                  onEdit={(patch, discrete) => editClip(selectedClip.id, patch, discrete)}
                />
              )}
              {tab === 'sound' && (
                <ClipPanel
                  clip={selectedClip}
                  onEdit={(patch, discrete) => editClip(selectedClip.id, patch, discrete)}
                />
              )}
              {tab === 'color' && (
                <GradePanel
                  grade={selectedClip.grade ?? NEUTRAL_GRADE}
                  onChange={(g, discrete) => editClip(selectedClip.id, { grade: g }, discrete)}
                />
              )}
            </Scroll>
          </>
        ) : cutAt !== null ? (
          <>
            <InspectorHead
              title="Transition"
              glyph={glyphOf(transitionAt(clips, cutAt).kind)}
              tint="motion"
              onBack={deselect}
            />
            <Scroll className="cam-scroll" key={`cut ${cutAt}`}>
              <TransitionPanel
                clips={clips}
                index={cutAt}
                onEdit={setTransition}
                onRandomizeAll={randomizeTransitions}
              />
            </Scroll>
          </>
        ) : (
          <>
            <InspectorHead title="Project" />
            <Scroll className="cam-scroll" key="project">
              <Section title="Format">
                <Choice
                  label="Shape"
                  value={ratio}
                  options={RATIO_LABELS.map(({ key, label }) => ({ key, label }))}
                  onChange={(v) => {
                    sealDiscrete();
                    setRatio(v);
                  }}
                />
                <Choice
                  label="Clips of another shape"
                  value={fillMode}
                  options={FILL_LABELS}
                  onChange={(v) => {
                    sealDiscrete();
                    setFillMode(v);
                  }}
                />
              </Section>
              {layers.length > 0 && (
                <LayerList layers={displayLayers} onSelect={selectLayer} onToggle={toggleLayerFlag} />
              )}
              <MarkerPanel
                markers={markers}
                duration={timelineDuration}
                selectedId={selectedMarkerId}
                onSelect={selectMarker}
                onEdit={editMarker}
                onRemove={removeMarker}
                onAdd={addMarkerAtPlayhead}
              />
              <GradePanel
                grade={globalGrade}
                note="On top of whatever each clip has of its own."
                onChange={(g, discrete) => {
                  if (discrete) sealDiscrete();
                  setGlobalGrade(g);
                }}
              />
              <Section title="Sound Effects">
                <Toggle
                  label="Sound Effects"
                  hint="Slashes, keys, whooshes and pencil strokes"
                  checked={sfxEnabled}
                  onChange={(v) => {
                    sealDiscrete();
                    setSfxEnabled(v);
                  }}
                />
                {sfxEnabled && (
                  <Slider
                    label="Volume"
                    shown={`${Math.round(sfxVolume * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={sfxVolume}
                    onChange={setSfxVolume}
                  />
                )}
              </Section>
              <Section title="New Captions" note="The ones already added keep what they have.">
                <Picker
                  label="Fonts"
                  value={boilPool}
                  options={FONT_POOLS.map((p) => ({ key: p.id, label: p.label }))}
                  onChange={(v) => {
                    sealDiscrete();
                    setBoilPool(v);
                  }}
                />
                <Toggle
                  label="Even Sizes"
                  hint="Every font at the same height"
                  checked={normalize}
                  onChange={(v) => {
                    sealDiscrete();
                    setNormalize(v);
                  }}
                />
              </Section>
            </Scroll>
          </>
        )}
      </aside>

      {!started && hydrated && (
        <StartScreen
          ratio={ratio}
          onRatio={(r) => {
            sealDiscrete();
            setRatio(r);
          }}
          onFiles={() => clipInput.current?.click()}
          onLibrary={() => setLibraryOpen('clip')}
          onProject={() => projectInput.current?.click()}
        />
      )}

      <p className="cam-toast" role="status" data-shown={notice.shown || undefined}>
        <span key={notice.n}>{notice.text}</span>
      </p>

      {findOpen && (
        <FindReplace
          captions={captionsForFind}
          onReveal={selectLayer}
          onReplaceOne={replaceOneCaption}
          onReplaceAll={replaceAllCaptions}
          onClose={() => setFindOpen(false)}
        />
      )}
      {helpOpen && <HelpPanel onClose={() => setHelpOpen(false)} />}
      {libraryOpen && (
        <LibraryBrowser
          title={LIBRARY_INTENT_TITLE[libraryOpen]}
          emptyHint={LIBRARY_INTENT_EMPTY[libraryOpen]}
          entries={library.filter((e) => LIBRARY_INTENT_MEDIA[libraryOpen].includes(e.media))}
          accept={LIBRARY_INTENT_ACCEPT[libraryOpen]}
          onClose={() => setLibraryOpen(null)}
          onUploadNew={() => libraryUploadNew(libraryOpen)}
          onUploadFile={(file) => libraryUploadFile(libraryOpen, file)}
          onPick={libraryPick}
          onRename={libraryRename}
          onDelete={libraryDelete}
        />
      )}
      {askToDelete && (
        <Alert
          title={`Delete “${layerLabel(askToDelete)}”?`}
          message={`You can bring it back with ${shortcut('Z')}.`}
          action="Delete"
          danger
          onConfirm={() => removeLayer(askToDelete.id)}
          onClose={() => setConfirmDeleteId(null)}
        />
      )}
      {startingOver && (
        <Alert
          title="Start a new video?"
          message="This one will be cleared from Camera. To keep it, save a project file first."
          action="New Video"
          danger
          onConfirm={startOver}
          onClose={() => setStartingOver(false)}
        />
      )}
      {!libraryOpen && veil}

      <FilePicker into={clipInput} accept="image/*,video/*" multiple onFiles={(fs) => void onFiles(fs)} />
      <FilePicker into={stickerImageInput} accept="image/*" onFiles={([f]) => onStickerFile(f, 'image')} />
      <FilePicker into={stickerVideoInput} accept="video/*" onFiles={([f]) => onStickerFile(f, 'video')} />
      <FilePicker into={musicInput} accept="audio/*" onFiles={([f]) => onMusicFile(f)} />
      <FilePicker
        into={projectInput}
        accept="application/json,.json"
        onFiles={([f]) => void loadProjectFile(f)}
      />
    </div>
  );
}

/** Where a box measured in fractions of the picture goes on it. */
/** Whether it can be seen at that moment, give or take a frame. */
function onScreen(layer: Layer, sec: number): boolean {
  const { start, end } = layerSpan(layer);
  return sec > start - 0.04 && sec < end + 0.04;
}

const inFrame = (b: Box): CSSProperties => ({
  left: `${b.x * 100}%`,
  top: `${b.y * 100}%`,
  width: `${b.w * 100}%`,
  height: `${b.h * 100}%`,
});

/** Something about a layer that would otherwise be puzzling, and the way out of it. */
function Flag({
  glyph,
  undo,
  onUndo,
  children,
}: {
  glyph: GlyphName;
  undo: string;
  onUndo: () => void;
  children: string;
}) {
  return (
    <div className="cam-flag">
      <Glyph name={glyph} size={16} />
      <span>{children}</span>
      <button onClick={onUndo}>{undo}</button>
    </div>
  );
}

/** Not shown: something else on the page presses it. */
function FilePicker({
  into,
  accept,
  multiple,
  onFiles,
}: {
  into: RefObject<HTMLInputElement | null>;
  accept: string;
  multiple?: boolean;
  /** Never none. */
  onFiles: (files: File[]) => void;
}) {
  return (
    <input
      ref={into}
      type="file"
      hidden
      accept={accept}
      multiple={multiple}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (files.length > 0) onFiles(files);
      }}
    />
  );
}
