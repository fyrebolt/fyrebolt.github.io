// ===== Wallpapers =====
//
// Drawn by scripts/wallpapers.py — run it again to change them or add one.
// Each comes with a blurred copy small enough to be inlined: it is what the Home
// Screen dissolves into behind an open app, and it stands in while the full
// picture is still on its way.

import tide from './wallpapers/tide.avif';
import tideWebp from './wallpapers/tide.webp';
import tideSmall from './wallpapers/tide-small.webp';
import tideBlur from './wallpapers/tide-blur.webp?inline';
import dusk from './wallpapers/dusk.avif';
import duskWebp from './wallpapers/dusk.webp';
import duskSmall from './wallpapers/dusk-small.webp';
import duskBlur from './wallpapers/dusk-blur.webp?inline';
import meadow from './wallpapers/meadow.avif';
import meadowWebp from './wallpapers/meadow.webp';
import meadowSmall from './wallpapers/meadow-small.webp';
import meadowBlur from './wallpapers/meadow-blur.webp?inline';
import slate from './wallpapers/slate.avif';
import slateWebp from './wallpapers/slate.webp';
import slateSmall from './wallpapers/slate-small.webp';
import slateBlur from './wallpapers/slate-blur.webp?inline';

export interface Wallpaper {
  id: string;
  label: string;
  avif: string;
  /** For a browser that can't read the other. */
  webp: string;
  /** For choosing it by. */
  small: string;
  blur: string;
  /** Its darkest region, for the browser's own chrome. */
  edge: string;
}

export const WALLPAPERS: readonly Wallpaper[] = [
  {
    id: 'tide',
    label: 'Tide',
    avif: tide,
    webp: tideWebp,
    small: tideSmall,
    blur: tideBlur,
    edge: '#10226f',
  },
  {
    id: 'dusk',
    label: 'Dusk',
    avif: dusk,
    webp: duskWebp,
    small: duskSmall,
    blur: duskBlur,
    edge: '#2a1666',
  },
  {
    id: 'meadow',
    label: 'Meadow',
    avif: meadow,
    webp: meadowWebp,
    small: meadowSmall,
    blur: meadowBlur,
    edge: '#083a42',
  },
  {
    id: 'slate',
    label: 'Slate',
    avif: slate,
    webp: slateWebp,
    small: slateSmall,
    blur: slateBlur,
    edge: '#1a1d24',
  },
];

export const wallpaperById = (id: string) => WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
