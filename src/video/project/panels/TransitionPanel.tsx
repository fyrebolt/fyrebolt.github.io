// ===== Settings for the cut between two clips =====
// Edits the transition entering the selected boundary (see project/transitions.ts).
// The boundary is picked on the clip strip; its length can be dragged there too.

import { Action, Choice, ChoiceGrid, Section, Slider, Toggle } from '../ui';
import type { VideoClip } from '../clips';
import type { Transition, TransitionKind } from '../transitions';
import {
  DIR_OPTIONS,
  MIN_TRANSITION_DUR,
  TRANSITION_OPTIONS,
  defaultFor,
  maxDurationAt,
  transitionAt,
} from '../transitions';

interface Props {
  clips: VideoClip[];
  /** Boundary index == the index of the INCOMING clip. */
  index: number;
  onEdit: (index: number, tr: Transition, discrete: boolean) => void;
  onRandomizeAll: () => void;
}

const KINDS = TRANSITION_OPTIONS.map((o) => ({ key: o.kind, label: o.label, glyph: o.glyph }));

export default function TransitionPanel({ clips, index, onEdit, onRandomizeAll }: Props) {
  if (index <= 0 || index >= clips.length) return null;
  const tr = transitionAt(clips, index);
  const maxDur = maxDurationAt(clips, index);
  const from = clips[index - 1];
  const to = clips[index];
  const sameSource = from.srcId === to.srcId;

  const setKind = (kind: TransitionKind): void => {
    if (kind === tr.kind) return;
    onEdit(index, kind === 'cut' ? { kind: 'cut', duration: 0 } : defaultFor(kind, clips, index), true);
  };
  const patch = (p: Partial<Transition>, discrete: boolean): void => onEdit(index, { ...tr, ...p }, discrete);

  return (
    <>
      <Section
        note={
          sameSource && tr.kind !== 'cut'
            ? 'Both sides are the same file, which can only play once at a time: the first one holds its last frame, and the sound dips instead of crossfading.'
            : 'It covers the end of one clip and the start of the next, so the video gets no shorter.'
        }
      >
        <ChoiceGrid cols={4} value={tr.kind} options={KINDS} onChange={setKind} />

        {tr.kind !== 'cut' && (
          <Slider
            label="Length"
            exact="s"
            min={MIN_TRANSITION_DUR}
            max={maxDur}
            step={0.01}
            value={Math.min(maxDur, tr.duration)}
            onChange={(v) => patch({ duration: v }, false)}
          />
        )}
        {(tr.kind === 'wipe' || tr.kind === 'push') && (
          <Choice
            label="Direction"
            value={tr.dir ?? 'left'}
            options={DIR_OPTIONS}
            onChange={(v) => patch({ dir: v }, true)}
          />
        )}
        {tr.kind === 'iris' && (
          <Choice
            label="Circle"
            value={tr.iris ?? 'in'}
            options={[
              { key: 'in', label: 'Opens' },
              { key: 'out', label: 'Closes' },
            ]}
            onChange={(v) => patch({ iris: v }, true)}
          />
        )}
        {tr.kind === 'flash' && (
          <Choice
            label="Flash to"
            value={tr.flash ?? 'white'}
            options={[
              { key: 'white', label: 'White' },
              { key: 'black', label: 'Black' },
            ]}
            onChange={(v) => patch({ flash: v }, true)}
          />
        )}
        {tr.kind !== 'cut' && (
          <Toggle
            label="Sound"
            hint={tr.kind === 'glitch' || tr.kind === 'flash' ? 'A digital stutter' : 'A whoosh'}
            checked={tr.sfx === true}
            onChange={(v) => patch({ sfx: v }, true)}
          />
        )}
      </Section>

      {clips.length > 2 && (
        <Section>
          <Action glyph="dices" onClick={onRandomizeAll}>
            Randomize Every Transition
          </Action>
        </Section>
      )}
    </>
  );
}
