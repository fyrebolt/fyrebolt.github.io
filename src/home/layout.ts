// ===== Home Screen layout =====
//
// iPadOS puts everything on the Home Screen — icons and widgets alike — on one
// uniform grid: an icon takes one cell, a widget takes a block of them. The
// grid is worked out from the size of the display, items flow into it in
// order, and what doesn't fit starts a new page. Nothing ever scrolls
// vertically, so the Dock can't be pushed off the bottom.
//
// The maths lives here, apart from React, because it is the part that decides
// whether anything is out of reach — worth being able to test directly.

import { NO_INSETS, type Insets } from '../os/layout.ts';

export interface HomeGrid {
  cols: number;
  rows: number;
  /** Distance between the centres of neighbouring cells, in px. */
  pitchX: number;
  pitchY: number;
  /** Where the grid starts, from the corner of the display. */
  left: number;
  top: number;
  /** Icon size, in px. */
  icon: number;
  /** How much smaller than its cells a widget is, across and down. */
  insetX: number;
  insetY: number;
}

export interface GridInput {
  width: number;
  height: number;
  /** One iPad (or iPhone) point, in px. */
  u: number;
  compact: boolean;
  /** Height the status bar takes, in px. */
  status: number;
  /** What the visitor's own device keeps for itself along the other edges. */
  safe?: Insets;
  /** One pixel of the display, in CSS px. */
  px?: number;
}

/** Room the Dock and the page dots need along the bottom, in points. */
const FOOT = { ipad: 138.5, phone: 136 };
/** The gap under the Dock, unless a real Home bar needs more. The same in os.css. */
const UNDER_DOCK = 9;

/**
 * The grid for a display. On an iPad it is 24 cells — six across in landscape,
 * four in portrait — at the spacing measured off Apple's own screenshots. A
 * phone gets four across and as many rows as comfortably fit.
 *
 * All of it is in whole pixels, and what goes in the middle of a cell leaves an even
 * number around it, so that everything lands on one. The browser would otherwise move
 * each thing in a widget to the nearest by itself, and not all the same way.
 */
export function homeGrid({
  width,
  height,
  u,
  compact,
  status,
  safe = NO_INSETS,
  px = 1,
}: GridInput): HomeGrid {
  const landscape = width > height;
  const under = Math.max(UNDER_DOCK * u, safe.bottom);
  const whole = (n: number) => Math.round(n / px) * px;
  const icon = whole((compact ? 60 : 68) * u);
  /** As near as a size gets to `n` from below, for an icon to be in the middle of it. */
  const around = (n: number) => icon + 2 * px * Math.floor((n - icon) / (2 * px));

  if (!compact) {
    const cols = landscape ? 6 : 4;
    const rows = landscape ? 4 : 6;
    const top = whole(Math.max(status, 34.5 * u));
    const pitchX = around(landscape ? width * 0.13554 : width * 0.225);
    const pitchY = around((height - top - FOOT.ipad * u - under) / rows);
    const small = around(Math.min(135 * u, pitchY * 0.84));
    return {
      cols,
      rows,
      pitchX,
      pitchY,
      left: whole((width - cols * pitchX) / 2),
      top,
      icon,
      insetX: pitchX - small,
      insetY: pitchY - small,
    };
  }

  const top = whole(status + 14 * u);
  const room = height - top - FOOT.phone * u - under;
  const rows = Math.max(1, Math.min(6, Math.floor(room / (91 * u))));
  // The same on both sides, whichever of them the camera is on.
  const side = Math.max(14 * u, safe.left, safe.right);
  const cols = landscape ? Math.max(4, Math.floor((width - 2 * side) / (112 * u))) : 4;
  const pitchX = around((width - 2 * side) / cols);
  // Extra height is shared out, but only so far: past this the rows drift apart
  // and stop reading as a grid.
  const pitchY = around(Math.min(118 * u, room / rows));
  return {
    cols,
    rows,
    pitchX,
    pitchY,
    left: whole((width - cols * pitchX) / 2),
    top,
    icon,
    insetX: pitchX - icon,
    insetY: 2 * whole(19 * u),
  };
}

export interface Span {
  w: number;
  h: number;
}

export interface Placed<T> extends Span {
  item: T;
  col: number;
  row: number;
}

/** Put in a list to start a new page there. */
export const PAGE_BREAK = Symbol('page break');

/**
 * Flow items into pages, in order. Each takes the first free spot, reading
 * left to right and top to bottom, so icons fill in around the widgets — but
 * once something has gone onto a new page, nothing after it goes back.
 *
 * Anything bigger than the page is cut down to fit it rather than lost.
 */
export function flow<T>(
  items: readonly (T | typeof PAGE_BREAK)[],
  spanOf: (item: T) => Span,
  cols: number,
  rows: number,
): Placed<T>[][] {
  const pages: Placed<T>[][] = [[]];
  let taken = new Set<number>();
  const turn = () => {
    if (!pages[pages.length - 1].length) return;
    pages.push([]);
    taken = new Set();
  };

  for (const item of items) {
    if (item === PAGE_BREAK) {
      turn();
      continue;
    }
    const it = item as T;
    const span = spanOf(it);
    const w = Math.min(cols, Math.max(1, span.w));
    const h = Math.min(rows, Math.max(1, span.h));
    let spot = findSpot(taken, w, h, cols, rows);
    if (!spot) {
      turn();
      spot = { col: 0, row: 0 };
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) taken.add((spot.row + y) * cols + spot.col + x);
    }
    pages[pages.length - 1].push({ item: it, ...spot, w, h });
  }
  if (pages.length > 1 && !pages[pages.length - 1].length) pages.pop();
  return pages;
}

function findSpot(taken: Set<number>, w: number, h: number, cols: number, rows: number) {
  for (let row = 0; row + h <= rows; row++) {
    for (let col = 0; col + w <= cols; col++) {
      let free = true;
      for (let y = 0; y < h && free; y++) {
        for (let x = 0; x < w && free; x++) free = !taken.has((row + y) * cols + col + x);
      }
      if (free) return { col, row };
    }
  }
  return null;
}
