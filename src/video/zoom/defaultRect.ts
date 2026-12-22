import { outputSizeFor } from '../render';
import type { RatioKey } from '../types';
import type { ZoomRect } from './types';

/** Where a zoom goes until it is told otherwise: the middle of the source, at about
 *  two thirds of its size, in the shape of the output. */
export function defaultZoomRect(srcW: number, srcH: number, ratio: RatioKey): ZoomRect {
  if (srcW <= 0 || srcH <= 0) return { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  const out = outputSizeFor(ratio, srcW, srcH);
  const wOverH = out.w / out.h / (srcW / srcH);
  let w: number;
  let h: number;
  if (wOverH >= 1) {
    w = 0.65;
    h = w / wOverH;
  } else {
    h = 0.65;
    w = h * wOverH;
  }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}
