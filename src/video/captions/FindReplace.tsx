// ===== Find & Replace panel (caption / typewriter text, current project) =====
//
// A floating panel opened with Cmd/Ctrl+F. It searches across every caption and
// typewriter element's text, navigates matches (next / prev), reveals the
// matched caption in context (the editor selects it + seeks to it), and replaces
// one or all. Replace-all is a single undo step — handled by the editor, which
// owns the mutations; this panel only computes matches and calls back.

import { useEffect, useMemo, useRef, useState } from 'react';
import Glyph from '../../ios/Glyph';
import { useAppActive } from '../../os/hooks';
import { findCaptionMatches } from './search';
import type { CaptionText } from './search';

interface Props {
  /** Every caption/typewriter element's live text, in navigation order. */
  captions: CaptionText[];
  /** Select + scroll/seek to a caption so the match is visible in context. */
  onReveal: (layerId: string) => void;
  /** Replace the single occurrence at `at` in one caption (one undo step). */
  onReplaceOne: (layerId: string, at: number, search: string, replacement: string, caseSensitive: boolean) => void;
  /** Replace every occurrence across all captions in ONE undo step; returns count. */
  onReplaceAll: (search: string, replacement: string, caseSensitive: boolean) => number;
  onClose: () => void;
}

export default function FindReplace({ captions, onReveal, onReplaceOne, onReplaceAll, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [active, setActive] = useState(0);
  const [note, setNote] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(
    () => findCaptionMatches(captions, search, caseSensitive),
    [captions, search, caseSensitive],
  );

  // Focus the search field on open.
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Keep the active index in range as matches change (typing, replacing, edits).
  useEffect(() => {
    setActive((a) => (matches.length === 0 ? 0 : Math.min(a, matches.length - 1)));
  }, [matches.length]);

  // Reveal the current match's caption whenever it changes (so the selection +
  // playhead follow the match you're on).
  const cur = matches.length > 0 ? matches[Math.min(active, matches.length - 1)] : null;
  const curKey = cur ? `${cur.layerId}:${cur.at}` : '';
  useEffect(() => {
    if (cur) onReveal(cur.layerId);
    // Reveal is keyed on the concrete match; onReveal is stable enough here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curKey]);

  // Esc closes the panel (capture, so it wins over the editor's own use of it).
  const frontmost = useAppActive();
  useEffect(() => {
    if (!frontmost) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [frontmost, onClose]);

  const go = (dir: 1 | -1) => {
    if (matches.length === 0) return;
    setNote('');
    setActive((a) => (a + dir + matches.length) % matches.length);
  };

  const doReplaceOne = () => {
    if (!cur || !search) return;
    setNote('');
    onReplaceOne(cur.layerId, cur.at, search, replacement, caseSensitive);
    // Matches refresh via the captions prop; advance to the next one.
    setActive((a) => a); // clamp effect handles range; stay on the same slot
  };

  const doReplaceAll = () => {
    if (!search) return;
    const n = onReplaceAll(search, replacement, caseSensitive);
    setNote(n > 0 ? `Replaced ${n}` : 'Nothing to replace');
  };

  const total = matches.length;
  const position = total > 0 ? Math.min(active, total - 1) + 1 : 0;

  const count = note || (search ? (total > 0 ? `${position} of ${total}` : 'Not found') : '');

  return (
    <div className="cam-find" role="search" aria-label="Find and replace">
      <div className="ios-search">
        <Glyph name="search" size={16} weight={2.2} />
        <input
          ref={searchRef}
          value={search}
          placeholder="Find in captions"
          aria-label="Find in captions"
          spellCheck={false}
          onChange={(e) => {
            setSearch(e.target.value);
            setNote('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              go(e.shiftKey ? -1 : 1);
            }
          }}
        />
        <small role="status">{count}</small>
      </div>
      <div className="cam-find-side">
        <button className="cam-tool" title="Previous" disabled={total === 0} onClick={() => go(-1)}>
          <Glyph name="chevron-left" size={19} weight={2.3} />
        </button>
        <button className="cam-tool" title="Next" disabled={total === 0} onClick={() => go(1)}>
          <Glyph name="chevron-right" size={19} weight={2.3} />
        </button>
        <button className="cam-tool" title="Close" onClick={onClose}>
          <Glyph name="x" size={18} weight={2.3} />
        </button>
      </div>
      <div className="ios-search">
        <Glyph name="pencil" size={15} weight={2.2} />
        <input
          value={replacement}
          placeholder="Replace with"
          aria-label="Replace with"
          spellCheck={false}
          onChange={(e) => setReplacement(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') doReplaceOne();
          }}
        />
        <button
          className="cam-case"
          title="Match case"
          aria-pressed={caseSensitive}
          onClick={() => setCaseSensitive((v) => !v)}
        >
          Aa
        </button>
      </div>
      <div className="cam-find-side">
        <button className="ios-btn" disabled={total === 0} onClick={doReplaceOne}>
          Replace
        </button>
        <button className="ios-btn" disabled={total === 0} onClick={doReplaceAll}>
          All
        </button>
      </div>
    </div>
  );
}
