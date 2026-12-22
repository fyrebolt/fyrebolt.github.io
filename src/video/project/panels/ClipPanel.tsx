// ===== A video clip's sound: mute, a volume curve, and a tremolo to put on it =====
//
// The curve is an ordered list of {t, level} points (clip-local seconds from the
// in-point; level = gain multiplier, 1 = original), interpolated linearly and held
// flat outside them, so no points is a flat 100%. The tremolo is only a way of
// writing such points: afterwards they can be dragged and deleted like any other.
// Mute silences the clip whatever the curve says, and keeps every point of it.

import { useCallback, useMemo, useState } from 'react';
import { Action, NumberField, Section, Toggle } from '../ui';
import VolumeCurveEditor from './VolumeCurveEditor';
import type { VideoClip } from '../clips';
import { clipLen, applyOscillation } from '../clips';

interface Props {
  clip: VideoClip;
  /** Patch the clip. `discrete` seals a one-shot action as its own undo entry. */
  onEdit: (patch: Partial<VideoClip>, discrete?: boolean) => void;
}

export default function ClipPanel({ clip, onEdit }: Props) {
  const len = clipLen(clip);
  const points = useMemo(() => clip.volume ?? [], [clip.volume]);
  const muted = clip.muted === true;

  // ---- oscillation generator ----
  const [whole, setWhole] = useState(true);
  const [rangeStart, setRangeStart] = useState(0);
  const [rangeEnd, setRangeEnd] = useState(len);
  const [freq, setFreq] = useState(4);
  const [depthPct, setDepthPct] = useState(40);
  const [centerPct, setCenterPct] = useState(100);

  const generate = useCallback(() => {
    const start = whole ? 0 : Math.max(0, Math.min(rangeStart, len));
    const end = whole ? len : Math.max(start, Math.min(rangeEnd, len));
    onEdit(
      {
        volume: applyOscillation(points, {
          start,
          end,
          freq: Math.max(0, freq),
          depth: depthPct / 100,
          center: centerPct / 100,
        }),
      },
      true,
    );
  }, [whole, rangeStart, rangeEnd, len, freq, depthPct, centerPct, points, onEdit]);

  return (
    <>
      <Section title="Volume">
        <Toggle label="Mute" checked={muted} onChange={(v) => onEdit({ muted: v }, true)} />
        <VolumeCurveEditor
          points={points}
          length={len}
          muted={muted}
          onEdit={(v, discrete) => onEdit({ volume: v }, discrete)}
        />
      </Section>
      {!muted && (
        <Section title="Tremolo" note="Writes points on the curve above, to change or delete like any others.">
          <NumberField label="Rate" unit="/s" min={0.1} max={20} step={0.1} value={freq} onChange={setFreq} />
          <NumberField label="Depth" unit="%" min={0} max={100} step={5} value={depthPct} onChange={setDepthPct} />
          <NumberField label="Around" unit="%" min={0} max={200} step={5} value={centerPct} onChange={setCenterPct} />
          <Toggle label="Whole clip" checked={whole} onChange={setWhole} />
          {!whole && (
            <>
              <NumberField label="From" min={0} max={len} step={0.05} value={Number(rangeStart.toFixed(2))} onChange={setRangeStart} />
              <NumberField label="To" min={0} max={len} step={0.05} value={Number(rangeEnd.toFixed(2))} onChange={setRangeEnd} />
            </>
          )}
          <Action onClick={generate}>Add Tremolo</Action>
        </Section>
      )}
    </>
  );
}
