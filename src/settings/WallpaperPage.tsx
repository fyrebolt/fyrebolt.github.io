import { Group } from '../ios';
import Glyph from '../ios/Glyph';
import { useSettings } from '../os/hooks';
import { setSettings } from '../os/settings';
import { WALLPAPERS, wallpaperById } from '../os/wallpapers';

export default function WallpaperPage() {
  const current = wallpaperById(useSettings().wallpaper);
  return (
    <Group note="All four were drawn for this iPad, by a script that is in its source code.">
      <div className="papers" role="radiogroup" aria-label="Wallpaper">
        {WALLPAPERS.map((w) => (
          <button
            key={w.id}
            className="paper"
            role="radio"
            aria-checked={w === current}
            onClick={() => setSettings({ wallpaper: w.id })}
          >
            <span className="paper-picture" style={{ backgroundImage: `url(${w.blur})` }}>
              <img src={w.small} alt="" draggable={false} />
              <span className="look-check" aria-hidden>
                <Glyph name="check" size={13} weight={3.4} />
              </span>
            </span>
            {w.label}
          </button>
        ))}
      </div>
    </Group>
  );
}
