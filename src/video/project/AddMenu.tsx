// ===== The + at the top: everything that can go in the video =====

import Glyph from '../../ios/Glyph';
import Menu, { MenuItem } from '../../ios/Menu';
import { ADD_GROUPS, type AddKind } from './kinds';

export type AddClip = 'file' | 'library' | 'blank';

const CLIPS: { from: AddClip; name: string; glyph: 'image-plus' | 'library-big' | 'square' }[] = [
  { from: 'file', name: 'Photo or Video', glyph: 'image-plus' },
  { from: 'library', name: 'From Library', glyph: 'library-big' },
  { from: 'blank', name: 'Blank Clip', glyph: 'square' },
];

export default function AddMenu({
  disabled,
  only,
  onAdd,
  onAddClip,
}: {
  disabled?: boolean;
  /** Why something can't be added, if it can't. */
  only: (kind: AddKind) => string | undefined;
  onAdd: (kind: AddKind) => void;
  onAddClip: (from: AddClip) => void;
}) {
  return (
    <Menu
      className="cam-tool"
      title="Add"
      disabled={disabled}
      label={<Glyph name="plus" size={23} weight={2.1} />}
    >
      <div className="cam-add">
        <Group title="Clip">
          {CLIPS.map((c) => (
            <MenuItem key={c.from} icon={c.glyph} onSelect={() => onAddClip(c.from)}>
              {c.name}
            </MenuItem>
          ))}
        </Group>
        {ADD_GROUPS.map((g) => (
          <Group key={g.title} title={g.title} tint={g.items[0].tint}>
            {g.items.map((it) => (
              <MenuItem
                key={it.kind}
                icon={it.glyph}
                hint={only(it.kind)}
                disabled={only(it.kind) !== undefined}
                onSelect={() => onAdd(it.kind)}
              >
                {it.name}
              </MenuItem>
            ))}
          </Group>
        ))}
      </div>
    </Menu>
  );
}

function Group({ title, tint, children }: { title: string; tint?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title} data-tint={tint}>
      <h3>{title}</h3>
      {children}
    </div>
  );
}
