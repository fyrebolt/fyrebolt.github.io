// ===== The wallpaper =====
//
// A new one fades in over the last, once it is here to be seen. If that takes a while,
// its blurred copy goes ahead and the picture sharpens out of it, which is also how
// the first one arrives.

import { useEffect, useState, type SyntheticEvent } from 'react';
import { wallpaperById } from './wallpapers';

/** How long to wait for the picture before its blurred copy goes without it, in ms. */
const PATIENCE = 250;

export default function Wallpaper({ id }: { id: string }) {
  // The one that was asked for is on top. The others are still showing under it.
  const [sheets, setSheets] = useState([{ id, key: 0 }]);
  const top = sheets[sheets.length - 1];
  if (top.id !== id) setSheets([...sheets, { id, key: top.key + 1 }]);

  return (
    <div className="wallpaper">
      {sheets.map(({ id, key }) => (
        <Sheet
          key={key}
          id={id}
          first={key === 0}
          onCovered={() => setSheets((all) => all.filter((sheet) => sheet.key >= key))}
        />
      ))}
    </div>
  );
}

function Sheet({ id, first, onCovered }: { id: string; first: boolean; onCovered: () => void }) {
  const paper = wallpaperById(id);
  const [arrived, setArrived] = useState(false);
  const [ahead, setAhead] = useState(first);

  useEffect(() => {
    if (arrived || ahead) return;
    const timer = setTimeout(() => setAhead(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [arrived, ahead]);

  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const show = () => setArrived(true);
    e.currentTarget.decode().then(show, show);
  };

  return (
    <div
      className="wallpaper-sheet"
      data-in={arrived || ahead || undefined}
      data-ahead={ahead || undefined}
      data-sharp={arrived || undefined}
      style={{ backgroundImage: `url(${paper.blur})` }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onCovered();
      }}
    >
      <picture>
        <source srcSet={paper.avif} type="image/avif" />
        <img src={paper.webp} alt="" draggable={false} decoding="async" onLoad={onLoad} />
      </picture>
    </div>
  );
}
