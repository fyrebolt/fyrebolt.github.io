import { continuousPath } from '../ios/geometry';
import { appById } from './apps';

// One file per app, named after its id. Dropping a new one in is all it takes.
const ICONS = import.meta.glob<string>('./icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const OUTLINE = continuousPath(120, 120, Infinity, 3);
const UNIT = continuousPath(1, 1, Infinity, 5);

/**
 * The icon shape and its edge highlight, defined once for the whole page. Every
 * icon refers to these, so a screenful of them costs one path between them.
 */
export function IconDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <clipPath id="icon-shape" clipPathUnits="objectBoundingBox">
          <path d={UNIT} />
        </clipPath>
        <linearGradient id="icon-light" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop stopColor="#fff" stopOpacity="0.62" />
          <stop offset="0.34" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.34" />
        </linearGradient>
        <path id="icon-edge" d={OUTLINE} fill="none" stroke="url(#icon-light)" strokeWidth="2.4" />
      </defs>
    </svg>
  );
}

/** An app's artwork, square and full-bleed: what a window wears as it opens. */
export function AppArtwork({ id }: { id: string }) {
  const src = ICONS[`./icons/${id}.svg`];
  if (src) return <img className="art-img" src={src} alt="" draggable={false} />;
  return <span className="art-fallback">{appById(id)?.label.charAt(0) ?? '?'}</span>;
}

/** An app icon: the artwork in its real shape. Sized by its container. */
export default function AppArt({ id }: { id: string }) {
  return (
    <span className="art" aria-hidden>
      <AppArtwork id={id} />
      <svg className="art-edge" viewBox="0 0 120 120">
        <use href="#icon-edge" />
      </svg>
    </span>
  );
}
