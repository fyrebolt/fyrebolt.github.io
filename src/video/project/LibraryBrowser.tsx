// ===== The library: everything that has been added to any project =====
//
// Opened when adding a clip, a sticker or a track, and showing only what could be
// one. Choosing something copies it into the project, which the caller does.
// Renaming or deleting it here changes what is on offer later and nothing else:
// projects that have used it have copies of their own.

import { useState } from 'react';
import Alert from '../../ios/Alert';
import Glyph, { type GlyphName } from '../../ios/Glyph';
import Menu, { MenuItem } from '../../ios/Menu';
import Sheet from '../../ios/Sheet';
import { useFileDrop } from '../../ios/useFileDrop';
import type { LibraryEntry, LibraryMedia } from './persist';
import { Rename } from './ui';

interface Props {
  title: string;
  /** Entries already filtered to the media kinds valid for this intent. */
  entries: LibraryEntry[];
  emptyHint: string;
  /** MIME-type prefixes ('image', 'video', 'audio') accepted when a file is dropped. */
  accept: string[];
  onClose: () => void;
  onUploadNew: () => void;
  /** A file dropped on it, matching `accept`: uploads it directly. */
  onUploadFile: (file: File) => void;
  onPick: (entry: LibraryEntry) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

const GLYPH: Record<LibraryMedia, GlyphName> = { video: 'film', image: 'image', audio: 'music' };

export default function LibraryBrowser({
  title,
  entries,
  emptyHint,
  accept,
  onClose,
  onUploadNew,
  onUploadFile,
  onPick,
  onRename,
  onDelete,
}: Props) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<LibraryEntry | null>(null);
  const veil = useFileDrop((files) => {
    const file = files.find((f) => accept.some((kind) => f.type.startsWith(kind)));
    if (file) onUploadFile(file);
  }, 'Drop to add');

  return (
    <>
      <Sheet title={title} onClose={onClose} wide>
        <div className="cam-library">
          <button className="cam-new" onClick={onUploadNew}>
            <Glyph name="plus" size={26} weight={2.2} />
            <span>Choose a File</span>
          </button>
          {entries.map((e) => (
            <figure key={e.id}>
              <button aria-label={`Add ${e.name}`} onClick={() => onPick(e)}>
                {e.thumb ? <img src={e.thumb} alt="" /> : <Glyph name={GLYPH[e.media]} size={30} weight={1.7} />}
              </button>
              <figcaption>
                {renaming === e.id ? (
                  <Rename
                    name={e.name}
                    onDone={(name) => {
                      setRenaming(null);
                      if (name) onRename(e.id, name);
                    }}
                  />
                ) : (
                  <span title={e.name}>{e.name}</span>
                )}
                <Menu
                  className="cam-more"
                  title={`More for ${e.name}`}
                  label={<Glyph name="ellipsis" size={18} weight={2.4} />}
                >
                  <MenuItem icon="pencil" onSelect={() => setRenaming(e.id)}>
                    Rename
                  </MenuItem>
                  <MenuItem icon="trash-2" danger onSelect={() => setDeleting(e)}>
                    Delete…
                  </MenuItem>
                </Menu>
              </figcaption>
            </figure>
          ))}
        </div>
        {entries.length === 0 && <p className="cam-note">{emptyHint}</p>}
        {veil}
      </Sheet>
      {deleting && (
        <Alert
          title={`Delete “${deleting.name}” from the library?`}
          message="Projects that already use it keep their own copy."
          action="Delete"
          danger
          onConfirm={() => onDelete(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
