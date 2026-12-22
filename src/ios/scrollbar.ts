import { swallowClick } from '../os/links.ts';

/** How long a bar stays once nothing is moving, in ms. */
const LINGER = 900;
/** A new page shows its bar once, by when it has finished sliding in. */
const ARRIVED = 620;
/** However long the page, there is something to see, and to get hold of. */
const SHORTEST = 34;
/** Off the ends of its track, and off the edge of the page. */
const GAP = 3;
/** How near the edge a mouse takes hold of it. */
const REACH = 14;

/**
 * How long a bar is and how far along its track, or nothing if there is no more to
 * see. Past either end of the page, where one that springs back goes, it is squeezed.
 */
export function thumb(view: number, all: number, at: number, track: number): { size: number; at: number } | null {
  const more = all - view;
  if (more < 2 || track < SHORTEST * 1.5) return null;
  const past = Math.max(0, -at, at - more);
  const size = Math.max(8, Math.max(SHORTEST, (track * view) / all) - past);
  return { size, at: (track - size) * Math.min(1, Math.max(0, at / more)) };
}

/** What differs between a bar down the side and one along the bottom. */
interface Way {
  bar: HTMLElement;
  view: 'clientHeight' | 'clientWidth';
  all: 'scrollHeight' | 'scrollWidth';
  at: 'scrollTop' | 'scrollLeft';
  from: 'scrollPaddingTop' | 'scrollPaddingLeft';
  to: 'scrollPaddingBottom' | 'scrollPaddingRight';
  mouse: 'clientY' | 'clientX';
}

/** Keeps the bars beside `el` in step with it, and lets a mouse drag them. */
export function follow(el: HTMLElement, down: HTMLElement, across: HTMLElement | null): () => void {
  const ways: Way[] = [
    {
      bar: down,
      view: 'clientHeight',
      all: 'scrollHeight',
      at: 'scrollTop',
      from: 'scrollPaddingTop',
      to: 'scrollPaddingBottom',
      mouse: 'clientY',
    },
  ];
  if (across) {
    ways.push({
      bar: across,
      view: 'clientWidth',
      all: 'scrollWidth',
      at: 'scrollLeft',
      from: 'scrollPaddingLeft',
      to: 'scrollPaddingRight',
      mouse: 'clientX',
    });
  }
  /** The bar the mouse is on, and the one it has hold of. */
  let near: Way | null = null;
  let held: { way: Way; id: number; mouse: number; at: number; per: number } | null = null;
  let timer = 0;

  const measure = (way: Way) => {
    const style = getComputedStyle(el);
    const from = (parseFloat(style[way.from]) || 0) + GAP;
    const track = el[way.view] - from - (parseFloat(style[way.to]) || 0) - GAP;
    return { from, track, thumb: thumb(el[way.view], el[way.all], el[way.at], track) };
  };

  const place = () => {
    for (const way of ways) {
      const { from, thumb } = measure(way);
      way.bar.hidden = !thumb;
      if (!thumb) continue;
      const along = from + thumb.at;
      const right = el.offsetLeft + el.clientWidth - GAP;
      const bottom = el.offsetTop + el.clientHeight - GAP;
      way.bar.style.setProperty('--size', `${thumb.size}px`);
      way.bar.style.translate =
        way.bar === down
          ? `calc(${right}px - 100%) ${el.offsetTop + along}px`
          : `${el.offsetLeft + along}px calc(${bottom}px - 100%)`;
    }
  };

  const rest = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (near || held) return;
      for (const { bar } of ways) delete bar.dataset.on;
    }, LINGER);
  };
  const show = () => {
    place();
    for (const { bar } of ways) bar.dataset.on = '';
    rest();
  };

  /** The bar under the mouse, if it is up. A hidden one isn't in anybody's way. */
  const under = (e: PointerEvent): Way | null => {
    if (e.pointerType !== 'mouse') return null;
    const way = ways.find(({ bar, mouse }) => {
      if (!('on' in bar.dataset) || bar.hidden) return false;
      const box = bar.getBoundingClientRect();
      const [edge, off, start, end] =
        mouse === 'clientY'
          ? [box.right, e.clientX, box.top, box.bottom]
          : [box.bottom, e.clientY, box.left, box.right];
      return edge + GAP - off < REACH && e[mouse] > start - GAP && e[mouse] < end + GAP;
    });
    return way ?? null;
  };
  const point = (way: Way | null) => {
    if (way === near) return;
    if (near) delete near.bar.dataset.near;
    if (way) way.bar.dataset.near = '';
    near = way;
    rest();
  };

  const onMove = (e: PointerEvent) => {
    if (!held) point(under(e));
    else if (held.id === e.pointerId) {
      el[held.way.at] = held.at + (e[held.way.mouse] - held.mouse) * held.per;
      e.stopPropagation();
    }
  };
  const onDown = (e: PointerEvent) => {
    const way = e.button === 0 ? under(e) : null;
    const { track, thumb } = way ? measure(way) : { track: 0, thumb: null };
    if (!way || !thumb) return;
    point(way);
    held = {
      way,
      id: e.pointerId,
      mouse: e[way.mouse],
      at: el[way.at],
      per: (el[way.all] - el[way.view]) / Math.max(1, track - thumb.size),
    };
    el.setPointerCapture(e.pointerId);
    e.stopPropagation();
  };
  // Nor is it the start of a selection, or of dragging a picture off the page.
  const onMouse = (e: MouseEvent) => {
    if (!held) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onUp = (e: PointerEvent) => {
    if (held?.id !== e.pointerId) return;
    held = null;
    if (e.type === 'pointerup') swallowClick();
    e.stopPropagation();
    point(under(e));
    rest();
  };
  const onLeave = () => {
    if (!held) point(null);
  };

  const first = window.setTimeout(show, ARRIVED);
  el.addEventListener('scroll', show, { passive: true });
  el.addEventListener('pointermove', onMove, true);
  el.addEventListener('pointerdown', onDown, true);
  el.addEventListener('mousedown', onMouse, true);
  el.addEventListener('pointerup', onUp, true);
  el.addEventListener('pointercancel', onUp, true);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    clearTimeout(first);
    clearTimeout(timer);
    el.removeEventListener('scroll', show);
    el.removeEventListener('pointermove', onMove, true);
    el.removeEventListener('pointerdown', onDown, true);
    el.removeEventListener('mousedown', onMouse, true);
    el.removeEventListener('pointerup', onUp, true);
    el.removeEventListener('pointercancel', onUp, true);
    el.removeEventListener('pointerleave', onLeave);
  };
}
