import { Group, Switch } from '../ios';
import { useSettings } from '../os/hooks';
import { prefersLessMotion, setSettings } from '../os/settings';

export default function MotionPage() {
  const { reduceMotion } = useSettings();
  // Asked for on the visitor's own device: ours can add to that, not overrule it.
  const already = prefersLessMotion();
  return (
    <Group
      flush
      note={
        already
          ? 'Your own device asks for less motion, so this is always on.'
          : 'Apps fade in and out, instead of flying out of their icons and back.'
      }
    >
      <label className="ios-row">
        <span className="settings-name">Reduce Motion</span>
        <Switch
          checked={already || reduceMotion}
          disabled={already}
          onChange={(on) => setSettings({ reduceMotion: on })}
        />
      </label>
    </Group>
  );
}
