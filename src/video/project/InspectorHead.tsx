// ===== The top of the inspector: what these settings are for =====

import { useState, type ReactNode } from 'react';
import Glyph, { type GlyphName } from '../../ios/Glyph';
import Menu, { MenuItem } from '../../ios/Menu';
import type { Tint } from './kinds';
import { Rename } from './ui';

export default function InspectorHead({
  title,
  glyph,
  tint,
  onBack,
  onRename,
  menu,
}: {
  title: string;
  glyph?: GlyphName;
  tint?: Tint;
  /** Lets go of it, which leaves the settings for the whole project. */
  onBack?: () => void;
  onRename?: (name: string) => void;
  /** What else can be done with it. */
  menu?: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  return (
    <header className="cam-head" data-root={onBack ? undefined : ''}>
      {onBack && (
        <button className="cam-tool" title="Back to the project" onClick={onBack}>
          <Glyph name="chevron-left" size={21} weight={2.3} />
        </button>
      )}
      {glyph && (
        <i className="cam-kind" data-tint={tint}>
          <Glyph name={glyph} size={17} weight={2.1} />
        </i>
      )}
      {renaming && onRename ? (
        <Rename
          name={title}
          onDone={(name) => {
            setRenaming(false);
            if (name) onRename(name);
          }}
        />
      ) : (
        <h2 title={title} onDoubleClick={onRename && (() => setRenaming(true))}>
          {title}
        </h2>
      )}
      {menu && (
        <Menu
          className="cam-tool"
          title="More"
          label={<Glyph name="ellipsis" size={20} weight={2.3} />}
        >
          {onRename && (
            <MenuItem icon="pencil" onSelect={() => setRenaming(true)}>
              Rename
            </MenuItem>
          )}
          {menu}
        </Menu>
      )}
    </header>
  );
}
