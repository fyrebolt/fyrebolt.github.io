/** How long to look for the end of something that doesn't say where it is, ms. */
const PATIENCE = 5000;

/**
 * How long it is in seconds, once its metadata has loaded.
 *
 * A recording made in a browser doesn't say: it was being written before anyone
 * knew. Asking for a moment far past the end makes the browser go and find it.
 */
export async function lengthOf(media: HTMLMediaElement): Promise<number> {
  if (Number.isFinite(media.duration)) return media.duration;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      media.removeEventListener('durationchange', check);
      resolve();
    };
    const check = () => {
      if (Number.isFinite(media.duration)) done();
    };
    const timer = setTimeout(done, PATIENCE);
    media.addEventListener('durationchange', check);
    media.currentTime = 1e7;
  });
  const { duration } = media;
  media.currentTime = 0;
  await new Promise((resolve) => {
    media.addEventListener('seeked', resolve, { once: true });
    setTimeout(resolve, 1000);
  });
  return Number.isFinite(duration) ? duration : 0;
}
