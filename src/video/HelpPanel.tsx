// ===== The keyboard shortcuts, and what the timeline does when it is dragged =====

import { Group } from '../ios';
import Sheet from '../ios/Sheet';
import { COMMAND } from '../os/device';

const GROUPS: { title: string; rows: [keys: string[], what: string][] }[] = [
  {
    title: 'Playback',
    rows: [
      [['Space'], 'Play or pause'],
      [['Home', 'End'], 'Start or end'],
      [['←', '→'], 'One frame back or forward'],
      [['J', 'K', 'L'], 'Rewind, stop, fast forward. Again for faster'],
      [['⌥', '←→'], 'Previous or next marker'],
    ],
  },
  {
    title: 'Editing',
    rows: [
      [['S'], 'Split the clip at the playhead'],
      [['M'], 'Add a marker at the playhead'],
      [[COMMAND, 'D'], 'Duplicate'],
      [[COMMAND, 'C'], 'Copy a clip'],
      [[COMMAND, 'V'], 'Paste it after the one selected'],
      [['Delete'], 'Delete'],
      [[COMMAND, 'Z'], 'Undo'],
      [['⇧', COMMAND, 'Z'], 'Redo'],
      [[COMMAND, 'F'], 'Find and replace in captions'],
    ],
  },
  {
    title: 'On the picture',
    rows: [
      [['←→↑↓'], 'Nudge what is selected'],
      [['⇧', '←→↑↓'], 'Nudge it further'],
      [['⇧', 'Click'], 'Select several, to move together'],
      [['Double-click'], 'Crop a clip or a sticker'],
      [['Esc'], 'Finish cropping, or deselect'],
    ],
  },
  {
    title: 'On the timeline',
    rows: [
      [['Drag a clip'], 'Move it in time'],
      [['Hold, then drag'], 'Change the order'],
      [['Drag a cut'], 'Set how long the transition takes'],
      [['Double-click the ruler'], 'Add a marker'],
      [[COMMAND, 'Scroll'], 'Zoom in and out'],
    ],
  },
];

export default function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Keyboard and Gestures" onClose={onClose}>
      {GROUPS.map((g) => (
        <Group key={g.title} title={g.title} flush>
          {g.rows.map(([keys, what]) => (
            <div key={what} className="ios-row cam-shortcut">
              <span>{what}</span>
              <span>
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </span>
            </div>
          ))}
        </Group>
      ))}
    </Sheet>
  );
}
