import { Group, Slider, Switch } from '../ios';
import Glyph from '../ios/Glyph';
import { isTouchscreen } from '../os/device';
import { canFillScreen, setFullScreen } from '../os/fullscreen';
import { useSettings } from '../os/hooks';
import { DIMMEST, resolvedTheme, setSettings } from '../os/settings';
import { wallpaperById } from '../os/wallpapers';

const LOOKS = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
] as const;

export default function DisplayPage() {
  const { theme, brightness, wallpaper, expanded } = useSettings();
  const now = resolvedTheme();
  const paper = wallpaperById(wallpaper);

  return (
    <>
      <Group title="Appearance" flush note="Automatic follows whatever your own device is set to.">
        <div className="looks" role="radiogroup" aria-label="Appearance">
          {LOOKS.map(({ id, label }) => (
            <button
              key={id}
              className="look"
              role="radio"
              aria-checked={now === id}
              onClick={() => setSettings({ theme: id })}
            >
              <span className="look-screen" data-look={id} aria-hidden>
                <img src={paper.blur} alt="" draggable={false} />
                <i />
                <i />
                <b />
              </span>
              <span>{label}</span>
              <span className="look-check" aria-hidden>
                <Glyph name="check" size={13} weight={3.4} />
              </span>
            </button>
          ))}
        </div>
        <label className="ios-row">
          <span className="settings-name">Automatic</span>
          <Switch
            checked={theme === 'auto'}
            onChange={(on) => setSettings({ theme: on ? 'auto' : now })}
          />
        </label>
      </Group>

      <Group title="Brightness">
        <div className="settings-slider">
          <Glyph name="sun-medium" size={17} filled />
          <Slider
            aria-label="Brightness"
            min={DIMMEST}
            max={1}
            step={0.01}
            value={brightness}
            onChange={(e) => setSettings({ brightness: Number(e.target.value) })}
          />
          <Glyph name="sun" size={23} filled />
        </div>
      </Group>

      {canFillScreen() && (
        <Group
          flush
          note={
            isTouchscreen()
              ? 'Puts the browser’s own buttons away.'
              : 'Puts the iPad’s frame away and gives its display the whole screen.'
          }
        >
          <label className="ios-row">
            <span className="settings-name">Full Screen</span>
            <Switch checked={expanded} onChange={setFullScreen} />
          </label>
        </Group>
      )}
    </>
  );
}
