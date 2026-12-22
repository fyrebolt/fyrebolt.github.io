// ===== Frames of a clip, for drawing it on the timeline =====
//
// A few stills from all through a source, taken once and kept for as long as the
// file is. A clip on the timeline shows whichever is nearest to each part of it, so
// it looks like itself, and a cut looks like a cut.

import type { ClipKind } from './clips';
import { lengthOf } from './media';

export interface Filmstrip {
  /** Evenly spaced through the source, each a small JPEG. */
  frames: string[];
  /** Width over height. */
  aspect: number;
  /** Seconds of source they are spread over; 0 for a photo. */
  duration: number;
}

/** Twice what a lane is tall, for sharp screens. */
const HEIGHT = 104;
const QUALITY = 0.68;
/** One a second, within reason. */
const countFor = (duration: number) => Math.max(5, Math.min(24, Math.round(duration)));

const cache = new WeakMap<Blob, Promise<Filmstrip | null>>();

export function getFilmstrip(blob: Blob, kind: ClipKind): Promise<Filmstrip | null> {
  let film = cache.get(blob);
  if (!film) {
    film = (kind === 'video' ? fromVideo(blob) : fromImage(blob)).catch(() => null);
    cache.set(blob, film);
  }
  return film;
}

/** The frame to show for a moment of the source. */
export function frameAt(film: Filmstrip, sec: number): string {
  const n = film.frames.length;
  const at = film.duration > 0 ? Math.floor((sec / film.duration) * n) : 0;
  return film.frames[Math.max(0, Math.min(n - 1, at))];
}

function still(source: CanvasImageSource, w: number, h: number): string {
  const canvas = document.createElement('canvas');
  canvas.height = HEIGHT;
  canvas.width = Math.max(1, Math.round((HEIGHT * w) / h));
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', QUALITY);
}

async function fromImage(blob: Blob): Promise<Filmstrip> {
  const image = await createImageBitmap(blob);
  const { width, height } = image;
  const frame = still(image, width, height);
  image.close();
  return { frames: [frame], aspect: width / height, duration: 0 };
}

/** Its own element: seeking the one being edited would be seen. */
async function fromVideo(blob: Blob): Promise<Filmstrip | null> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await once(video, 'loadeddata');
    const { videoWidth: w, videoHeight: h } = video;
    const duration = await lengthOf(video);
    if (!w || !h || !duration) return null;
    const n = countFor(duration);
    const frames: string[] = [];
    for (let i = 0; i < n; i++) {
      const seeked = once(video, 'seeked');
      video.currentTime = ((i + 0.5) / n) * duration;
      await seeked;
      frames.push(still(video, w, h));
    }
    return { frames, aspect: w / h, duration };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Gives up rather than hang on a file the browser can open but not seek. */
function once(el: HTMLMediaElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event}`)), 5000);
    const settle = (then: () => void) => () => {
      clearTimeout(timer);
      then();
    };
    el.addEventListener(event, settle(resolve), { once: true });
    el.addEventListener('error', settle(() => reject(new Error('unreadable'))), { once: true });
  });
}
