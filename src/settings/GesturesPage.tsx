import GestureDemo from '../home/GestureDemo';
import { GESTURES } from '../home/gestures';
import { Group } from '../ios';
import { COMMAND, shortcut } from '../os/device';

const KEYS: readonly { does: string; keys: string[] }[] = [
  { does: 'Search the Home Screen', keys: ['A–Z', shortcut('K')] },
  { does: 'Turn its pages', keys: ['←', '→'] },
  { does: 'Go back, as far as Home', keys: [COMMAND === '⌘' ? '⌘[' : 'Alt+←'] },
  { does: 'Put away whatever is on top', keys: ['Esc'] },
];

export default function GesturesPage() {
  return (
    <>
      <Group title="Gestures" flush note="All of them work with a finger, a mouse or a trackpad.">
        <ul className="gestures">
          {GESTURES.map((g) => (
            <li key={g.id} className="ios-row">
              <GestureDemo id={g.id} />
              <span>
                <b>{g.title}</b>
                <small>{g.body}</small>
              </span>
            </li>
          ))}
        </ul>
      </Group>
      <Group title="Keyboard" flush>
        {KEYS.map(({ does, keys }) => (
          <div className="ios-row" key={does}>
            <span className="settings-name">{does}</span>
            <span className="settings-keys">
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </span>
          </div>
        ))}
      </Group>
    </>
  );
}
