import type { PDFPageProxy } from 'pdfjs-dist';

/**
 * Draw a page of a PDF to fill `canvas`, sharp at `cssWidth` px across.
 *
 * It renders into a scratch canvas, not the mounted one: pdf.js refuses to run
 * two renders against a single canvas, and StrictMode (plus HMR) runs effects
 * twice against the same mounted node. Blitting the finished bitmap also means
 * a cancelled run never leaves a half-drawn page on screen.
 *
 * Resolves to false if `cancelled` turned true along the way.
 */
export async function drawPage(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cancelled: () => boolean,
): Promise<boolean> {
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
  const scratch = document.createElement('canvas');
  scratch.width = Math.floor(viewport.width);
  scratch.height = Math.floor(viewport.height);
  const ctx = scratch.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  await page.render({ canvasContext: ctx, viewport }).promise;
  if (cancelled()) return false;
  canvas.width = scratch.width;
  canvas.height = scratch.height;
  canvas.getContext('2d')?.drawImage(scratch, 0, 0);
  return true;
}
