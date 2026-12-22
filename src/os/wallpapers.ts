// ===== Wallpapers =====
//
// Rendered by scripts/wallpapers.py — run it again to change them or add one.
// Each comes with a thumbnail-sized blurred copy, small enough to be inlined:
// it is what the Home Screen dissolves into behind an open app, and it stands
// in while the full picture is still on its way.

import tide from './wallpapers/tide.webp';
import tideBlur from './wallpapers/tide-blur.webp?inline';
import dusk from './wallpapers/dusk.webp';
import duskBlur from './wallpapers/dusk-blur.webp?inline';
import meadow from './wallpapers/meadow.webp';
import meadowBlur from './wallpapers/meadow-blur.webp?inline';
import slate from './wallpapers/slate.webp';
import slateBlur from './wallpapers/slate-blur.webp?inline';

export interface Wallpaper {
  id: string;
  label: string;
  src: string;
  blur: string;
  /** Its darkest region, for the browser's own chrome. */
  edge: string;
}

export const WALLPAPERS: readonly Wallpaper[] = [
  { id: 'tide', label: 'Tide', src: tide, blur: tideBlur, edge: '#10226f' },
  { id: 'dusk', label: 'Dusk', src: dusk, blur: duskBlur, edge: '#2a1666' },
  { id: 'meadow', label: 'Meadow', src: meadow, blur: meadowBlur, edge: '#083a42' },
  { id: 'slate', label: 'Slate', src: slate, blur: slateBlur, edge: '#1a1d24' },
];

export const wallpaperById = (id: string) => WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
