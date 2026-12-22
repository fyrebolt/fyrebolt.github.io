import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Group } from '../ios';
import Glyph from '../ios/Glyph';

// The parts a tracker's "Data and Updates" page is made of.

/** Progress of an in-browser import of a data export. */
export interface ImportState {
  busy: boolean;
  error?: string;
  note?: string;
}

/** One fact, for inside a <dl>. */
export function Fact({ name, value, note }: { name: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="ios-row tk-fact">
      <dt>{name}</dt>
      <dd>
        {value}
        {note && <small>{note}</small>}
      </dd>
    </div>
  );
}

/** The daily job has clearly missed more than one day, and what to do about it. */
export function Late({ hours, children }: { hours: number; children: ReactNode }) {
  const days = Math.floor(hours / 24);
  const age = days >= 1 ? `${days} day${days === 1 ? '' : 's'}` : `${Math.round(hours)} hours`;
  return (
    <Group flush>
      <div className="tk-warn" role="status">
        <Glyph name="triangle-alert" size={21} />
        <p>
          <b>Tracking may have stopped</b>
          The last pull that worked was {age} ago. {children}
        </p>
      </div>
    </Group>
  );
}

/** Take files in, give the merged result out, or throw them away again. */
export function ExportGroup({
  title,
  accept,
  note,
  state,
  onFiles,
  onDownload,
  onClear,
}: {
  title: string;
  /** What the file picker lets through. */
  accept: string;
  note: ReactNode;
  state: ImportState;
  onFiles: (files: File[]) => void;
  onDownload?: () => void;
  onClear?: () => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <Group title={title} flush note={note}>
        <button
          className="ios-row tk-do"
          onClick={() => picker.current?.click()}
          disabled={state.busy}
        >
          {state.busy ? 'Reading Your Export…' : 'Import an Export…'}
        </button>
        {onDownload && (
          <button className="ios-row tk-do" onClick={onDownload}>
            Download history.json
          </button>
        )}
        {onClear && (
          <button className="ios-row tk-do" data-destructive onClick={onClear}>
            Clear What’s Saved in This Browser
          </button>
        )}
      </Group>
      <ImportNote state={state} />
      <input
        ref={picker}
        type="file"
        accept={accept}
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />
    </>
  );
}

/** How an import went. Floats over the app when it was started by dropping a file. */
export function ImportNote({ state, floating }: { state: ImportState; floating?: boolean }) {
  // Once it's over, a message shouldn't outstay it.
  const [seen, setSeen] = useState<ImportState>(state);
  const text = state.busy ? 'Reading your export…' : (state.error ?? state.note);
  useEffect(() => {
    if (!floating || state.busy || !text) return;
    const id = setTimeout(() => setSeen(state), 6000);
    return () => clearTimeout(id);
  }, [floating, state, text]);
  if (!text || (floating && seen === state)) return null;
  return (
    <p
      className={floating ? 'tk-toast' : 'ios-group-note'}
      data-down={state.error ? '' : undefined}
      role="status"
    >
      {text}
    </p>
  );
}

/** How old the numbers are, flagged if that is older than they should be. */
export function Age({ of, late, children }: { of: string; late: boolean; children: ReactNode }) {
  return (
    <time className="tk-age" dateTime={of}>
      {late && <Glyph name="triangle-alert" size={16} weight={2.2} />}
      {children}
    </time>
  );
}
