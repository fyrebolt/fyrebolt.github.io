// ===== Continuous corners =====
//
// iOS never uses a plain rounded rectangle. A CSS border-radius goes from a
// straight edge straight into a circular arc, and the eye picks up the join as
// a faint bump; Apple's corners ease into the curve over about one and a half
// times the radius instead. These are the control points UIKit itself uses
// (`UIBezierPath(roundedRect:cornerRadius:)`), as multiples of the radius, so
// the shape is the real one rather than a superellipse that resembles it.

/** Where a corner starts to leave the edge. */
const START = 1.528665;
const C1 = 1.08849296;
const C2 = 0.86840694;
const X1 = 0.63149379;
const Y1 = 0.07491139;
const CX = 0.37282383;
const CY = 0.16905956;

/** An app icon's corner radius, as a fraction of its size. */
export const ICON_RADIUS = 0.2237;

/**
 * SVG path for a `w` x `h` rectangle with continuous corners. The radius is
 * capped where opposite curves would meet; `Infinity` asks for the app-icon
 * shape.
 */
export function continuousPath(w: number, h: number, radius: number, digits = 2): string {
  const side = Math.min(w, h);
  const r = Math.max(
    0,
    Math.min(radius === Infinity ? side * ICON_RADIUS : radius, side / 2 / START),
  );
  if (r <= 0) return `M0 0H${w}V${h}H0Z`;
  const p = (x: number, y: number) => `${+x.toFixed(digits)} ${+y.toFixed(digits)}`;
  const s = START * r;
  const [a, b, x, y, c, d] = [C1 * r, C2 * r, X1 * r, Y1 * r, CX * r, CY * r];
  return [
    `M${p(s, 0)}L${p(w - s, 0)}`,
    `C${p(w - a, 0)} ${p(w - b, 0)} ${p(w - x, y)}`,
    `C${p(w - c, d)} ${p(w - d, c)} ${p(w - y, x)}`,
    `C${p(w, b)} ${p(w, a)} ${p(w, s)}`,
    `L${p(w, h - s)}`,
    `C${p(w, h - a)} ${p(w, h - b)} ${p(w - y, h - x)}`,
    `C${p(w - d, h - c)} ${p(w - c, h - d)} ${p(w - x, h - y)}`,
    `C${p(w - b, h)} ${p(w - a, h)} ${p(w - s, h)}`,
    `L${p(s, h)}`,
    `C${p(a, h)} ${p(b, h)} ${p(x, h - y)}`,
    `C${p(c, h - d)} ${p(d, h - c)} ${p(y, h - x)}`,
    `C${p(0, h - b)} ${p(0, h - a)} ${p(0, h - s)}`,
    `L${p(0, s)}`,
    `C${p(0, a)} ${p(0, b)} ${p(y, x)}`,
    `C${p(d, c)} ${p(c, d)} ${p(x, y)}`,
    `C${p(b, 0)} ${p(a, 0)} ${p(s, 0)}Z`,
  ].join('');
}
