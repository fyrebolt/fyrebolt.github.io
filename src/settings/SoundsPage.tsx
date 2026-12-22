import { Group, Slider, Switch } from '../ios';
import Glyph from '../ios/Glyph';
import { useSettings } from '../os/hooks';
import { setSettings, setSilent } from '../os/settings';

export default function SoundsPage() {
  const { volume } = useSettings();
  return (
    <>
      <Group title="Volume">
        <div className="settings-slider">
          <Glyph name="volume" size={18} />
          <Slider
            aria-label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setSettings({ volume: Number(e.target.value) })}
          />
          <Glyph name="volume-2" size={21} />
        </div>
      </Group>
      <Group
        flush
        note="For the games and for Camera’s preview. A video you export keeps its own sound, whatever this says."
      >
        <label className="ios-row">
          <span className="settings-name">Silent Mode</span>
          <Switch checked={volume === 0} onChange={setSilent} />
        </label>
      </Group>
    </>
  );
}
