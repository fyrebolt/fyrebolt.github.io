// ===== What each kind of layer is called, drawn as and coloured =====
//
// One answer for everywhere a layer turns up: the Add menu, the Layers list, its
// bar on the timeline and the title of its settings.

import type { GlyphName } from '../../ios/glyphs';
import type { Layer } from './types';

/** The sorts of thing that go on the timeline. Each has a colour there. */
export type Tint = 'text' | 'media' | 'audio' | 'motion' | 'draw';

export type AddKind =
  | 'banner'
  | 'boil'
  | 'typewriter'
  | 'zoom'
  | 'timemachine'
  | 'sketch'
  | 'highlighter'
  | 'dramatic-normal'
  | 'dramatic-inverse'
  | 'dramatic-reflection'
  | 'sticker-image'
  | 'sticker-video'
  | 'music';

export interface Kind {
  name: string;
  glyph: GlyphName;
  tint: Tint;
}

const KINDS: Record<AddKind, Kind> = {
  boil: { name: 'Caption', glyph: 'captions', tint: 'text' },
  typewriter: { name: 'Typewriter', glyph: 'keyboard', tint: 'text' },
  'dramatic-normal': { name: 'Dramatic Word', glyph: 'type', tint: 'text' },
  'dramatic-inverse': { name: 'Inverse Word', glyph: 'contrast', tint: 'text' },
  'dramatic-reflection': { name: 'Reflection Word', glyph: 'flip-vertical-2', tint: 'text' },
  banner: { name: 'Entrance Banner', glyph: 'swords', tint: 'text' },
  'sticker-image': { name: 'Image Sticker', glyph: 'image', tint: 'media' },
  'sticker-video': { name: 'Video Sticker', glyph: 'clapperboard', tint: 'media' },
  music: { name: 'Audio', glyph: 'music', tint: 'audio' },
  zoom: { name: 'Zoom', glyph: 'zoom-in', tint: 'motion' },
  timemachine: { name: 'Time Machine', glyph: 'gauge', tint: 'motion' },
  sketch: { name: 'Sketch', glyph: 'pencil', tint: 'draw' },
  highlighter: { name: 'Highlighter', glyph: 'highlighter', tint: 'draw' },
};

/** Everything that can be added, in the groups the Add menu shows it in. */
export const ADD_GROUPS: { title: string; items: ({ kind: AddKind } & Kind)[] }[] = (
  [
    ['Media', ['sticker-image', 'sticker-video', 'music']],
    ['Text', ['boil', 'typewriter', 'dramatic-normal', 'dramatic-inverse', 'dramatic-reflection', 'banner']],
    ['Motion', ['zoom', 'timemachine']],
    ['Drawing', ['sketch', 'highlighter']],
  ] as [string, AddKind[]][]
).map(([title, kinds]) => ({ title, items: kinds.map((kind) => ({ kind, ...KINDS[kind] })) }));

export function kindOf(l: Layer): Kind {
  switch (l.kind) {
    case 'caption':
      return KINDS[l.el.kind === 'typewriter' ? 'typewriter' : 'boil'];
    case 'dramatic':
      return KINDS[`dramatic-${l.el.mode}`];
    case 'sticker':
      return KINDS[`sticker-${l.el.source}`];
    default:
      return KINDS[l.kind];
  }
}

/** Captions and words are known by what they say, everything else by its name. */
export function layerLabel(l: Layer): string {
  if (l.kind === 'caption') return l.el.text.split('\n')[0] || l.name;
  if (l.kind === 'dramatic') return (l.el.text || l.name).toUpperCase();
  return l.name;
}

/** Whether `name` is what it is known by, and so worth changing. */
export const canRename = (l: Layer) => l.kind !== 'caption' && l.kind !== 'dramatic';
