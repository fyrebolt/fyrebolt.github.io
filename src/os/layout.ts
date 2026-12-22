// ===== Device and window layout =====
//
// Where the iPad sits in the browser window and where app windows sit on the
// iPad. All of it is arithmetic on sizes, so none of it touches the DOM.
//
// The proportions are measured off Apple's own iPadOS press images (an 11-inch
// iPad Pro in landscape, 1210 x 834 points) rather than eyeballed. `u` below is
// one of those points at whatever size the screen is being drawn: an icon is
// always 68u, so the Home Screen keeps its proportions from a laptop to a wall.

/** The 11-inch iPad Pro's screen, in points. */
const LONG = 1210;
const SHORT = 834;
/** Bezel width and corner radii, as fractions of the screen's long side. */
const BEZEL = 0.0371;
const OUTER_RADIUS = 0.0605;
const SCREEN_RADIUS = 0.0254;
/** Past this the iPad stops looking like one and starts looking like a TV. */
const MAX_LONG = 1420;
/** Below these a framed iPad is mostly frame, so the frame goes. */
const MIN_FRAMED = { long: 700, short: 470 };

/** How far in from each edge the visitor's own device needs things kept, in px. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface DeviceMetrics {
  /** `frame` draws the iPad's body; `bleed` lets the screen fill the window. */
  mode: 'frame' | 'bleed';
  /** Phone-sized screens get iPhone rules: four columns, one-row switcher. */
  compact: boolean;
  landscape: boolean;
  /** Screen size in CSS px. */
  width: number;
  height: number;
  /** One iPad point, in CSS px. */
  u: number;
  /** One pixel of the display, in CSS px. */
  px: number;
  bezel: number;
  outerRadius: number;
  screenRadius: number;
  /** Where the camera, the corners and the Home bar of a real phone or iPad are. */
  safe: Insets;
}

export function deviceMetrics(
  vw: number,
  vh: number,
  { bleed = false, safe = NO_INSETS, px = 1 }: { bleed?: boolean; safe?: Insets; px?: number } = {},
): DeviceMetrics {
  const landscape = vw >= vh;
  const margin = Math.min(44, Math.max(14, Math.min(vw, vh) * 0.034));
  const availLong = (landscape ? vw : vh) - 2 * margin;
  const availShort = (landscape ? vh : vw) - 2 * margin;
  const long = Math.min(
    MAX_LONG,
    availLong / (1 + 2 * BEZEL),
    availShort / (SHORT / LONG + 2 * BEZEL),
  );
  const short = (long * SHORT) / LONG;

  if (!bleed && long >= MIN_FRAMED.long && short >= MIN_FRAMED.short) {
    // Whole pixels, and as many on one side of it as on the other. A screen that begins
    // halfway into one has a soft edge for good, and so has everything drawn on it.
    const fit = (room: number, size: number) => room - 2 * px * Math.round((room - size) / (2 * px));
    const width = fit(vw, landscape ? long : short);
    const height = fit(vh, landscape ? short : long);
    return {
      mode: 'frame',
      compact: false,
      landscape,
      width,
      height,
      u: long / LONG,
      px,
      bezel: Math.round(long * BEZEL),
      outerRadius: long * OUTER_RADIUS,
      screenRadius: long * SCREEN_RADIUS,
      // The frame stands well clear of all of them.
      safe: NO_INSETS,
    };
  }

  const compact = Math.min(vw, vh) < 560;
  return {
    mode: 'bleed',
    compact,
    landscape,
    width: vw,
    height: vh,
    u: compact
      ? // A phone is laid out in iPhone points, 393 across.
        Math.min(1.2, Math.max(0.82, Math.min(vw, vh) / 393))
      : Math.min(1.35, Math.min(vw / (landscape ? LONG : SHORT), vh / (landscape ? SHORT : LONG))),
    px,
    bezel: 0,
    outerRadius: 0,
    screenRadius: 0,
    safe,
  };
}

/** A window's place on the screen: centre, size and corner radius. */
export interface Rect {
  cx: number;
  cy: number;
  w: number;
  h: number;
  r: number;
}

export interface SwitcherLayout {
  /** One per open app, oldest first, before scrolling. */
  slots: Rect[];
  /** Card size as a fraction of the screen. */
  scale: number;
  /** How far the cards can scroll. 0 when they all fit. */
  maxScroll: number;
}

/**
 * The App Switcher.
 *
 * iPadOS lays cards out in two rows once there are enough of them; the newest
 * is at the right-hand end and `maxScroll` is measured from there, so opening
 * the switcher always starts on what you were just doing. A phone gets the
 * iPhone's single row of big cards instead.
 */
export function switcherLayout(
  count: number,
  width: number,
  height: number,
  compact: boolean,
): SwitcherLayout {
  if (count <= 0) return { slots: [], scale: 0.3, maxScroll: 0 };

  if (compact) {
    const scale = height > width ? 0.68 : 0.56;
    const w = width * scale;
    const h = height * scale;
    const pitch = w + Math.max(14, width * 0.045);
    const slots = Array.from({ length: count }, (_, i) => ({
      cx: width / 2 - (count - 1 - i) * pitch,
      cy: height * 0.5,
      w,
      h,
      r: 26,
    }));
    return { slots, scale, maxScroll: (count - 1) * pitch };
  }

  const rows = count <= 3 ? 1 : 2;
  const cols = Math.ceil(count / rows);
  const scale = rows === 2 ? 0.3 : [0.5, 0.42, 0.3][count - 1];
  const w = width * scale;
  const h = height * scale;
  const gap = width * (rows === 2 || count === 3 ? 0.041 : 0.05);
  const pitch = w + gap;
  const contentW = cols * w + (cols - 1) * gap;
  const pad = width * 0.045;
  const maxScroll = Math.max(0, contentW + 2 * pad - width);
  // Right-aligned when it overflows, centred when it doesn't.
  const right = maxScroll > 0 ? width - pad : (width + contentW) / 2;
  const rowY = rows === 1 ? [height * 0.46] : [height * 0.266, height * 0.649];

  const slots = Array.from({ length: count }, (_, i) => {
    const fromNewest = count - 1 - i;
    const col = Math.floor(fromNewest / rows);
    const row = fromNewest % rows;
    return { cx: right - w / 2 - col * pitch, cy: rowY[row], w, h, r: 14 };
  });
  return { slots, scale, maxScroll };
}

/**
 * The size and place of an app window while the Home indicator is being
 * dragged, given how far up (`up`) and where across (`x`, from `x0`) the finger
 * is.
 *
 * The window shrinks quickly at first and then reluctantly, and it is hung from
 * the finger: the point that was grabbed stays under the pointer sideways, and
 * nearly does vertically, so it reads as holding the app rather than as playing
 * an animation about it.
 */
export function dragRect(
  up: number,
  x: number,
  x0: number,
  width: number,
  height: number,
  radius: number,
): Rect {
  const t = Math.max(0, up) / height;
  const s = 1 / (1 + 2.1 * t);
  const bottom = height - Math.max(0, up) * (1 - 0.34 * t);
  return {
    cx: x - (x0 - width / 2) * s,
    cy: bottom - (height * s) / 2,
    w: width * s,
    h: height * s,
    r: radius + (Math.max(22, radius) - radius) * Math.min(1, t * 5),
  };
}
