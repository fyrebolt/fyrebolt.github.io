// ===== Settings for an audio track: trim, loop, mute and volume =====
//
// `in`/`out` choose a stretch of the file; `start`/`dur` place it on the timeline
// (`start` is dragged there). Looping repeats the stretch to fill `dur`. Its volume
// is the same curve a clip has, over the time it is placed for.

import { Section, Slider, Toggle } from '../ui';
import VolumeCurveEditor from './VolumeCurveEditor';
import type { MusicElement } from '../../music/types';
import { segLen } from '../../music/types';
import { MIN_CLIP_LEN } from '../clips';

interface Props {
  el: MusicElement;
  /** Patch the element. `discrete` seals a one-shot action as its own undo entry. */
  onEdit: (patch: Partial<MusicElement>, discrete?: boolean) => void;
}

const fmt = (s: number) => `${s.toFixed(2)} s`;

export default function MusicPanel({ el, onEdit }: Props) {
  const muted = el.muted === true;
  const seg = segLen(el);
  const src = Math.max(MIN_CLIP_LEN, el.srcDuration);

  return (
    <>
      <Section>
        <Slider
          label="From"
          shown={fmt(el.in)}
          min={0}
          max={Math.max(0, src - MIN_CLIP_LEN)}
          step={0.05}
          value={el.in}
          onChange={(v) => onEdit({ in: Math.max(0, Math.min(v, el.out - MIN_CLIP_LEN)) })}
        />
        <Slider
          label="To"
          shown={fmt(el.out)}
          min={MIN_CLIP_LEN}
          max={src}
          step={0.05}
          value={el.out}
          onChange={(v) => onEdit({ out: Math.min(src, Math.max(v, el.in + MIN_CLIP_LEN)) })}
        />
        <Slider
          label="Length on the timeline"
          shown={fmt(el.dur)}
          min={MIN_CLIP_LEN}
          max={Math.max(seg, 120)}
          step={0.1}
          value={el.dur}
          onChange={(v) => onEdit({ dur: Math.max(MIN_CLIP_LEN, v) })}
        />
        <Toggle
          label="Loop"
          hint="Repeats to fill its length"
          checked={el.loop}
          onChange={(v) => onEdit({ loop: v }, true)}
        />
      </Section>
      <Section title="Volume">
        <Toggle label="Mute" checked={muted} onChange={(v) => onEdit({ muted: v }, true)} />
        <VolumeCurveEditor
          points={el.volume ?? []}
          length={el.dur}
          muted={muted}
          onEdit={(v, discrete) => onEdit({ volume: v }, discrete)}
        />
      </Section>
    </>
  );
}
