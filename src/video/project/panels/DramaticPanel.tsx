// ===== Settings for a dramatic word =====
// It is placed by dragging it on the picture. Two of them are never up at once: the
// timeline stops each at its neighbours.

import { Choice, ColorField, NumberField, Section, Slider } from '../ui';
import { round2 } from '../constants';
import type { WordMode } from '../../dramatic/types';
import type { DramaticLayer } from '../types';

const MODES: { key: WordMode; label: string }[] = [
  { key: 'normal', label: 'Word' },
  { key: 'inverse', label: 'Inverse' },
  { key: 'reflection', label: 'Reflection' },
];

const ABOUT: Record<WordMode, string> = {
  normal: 'A see-through word over the video.',
  inverse: 'Everything but the word is dimmed.',
  reflection: 'The video turns negative behind the word.',
};

const STRENGTH: Record<WordMode, string> = {
  normal: 'Opacity',
  inverse: 'Dimming',
  reflection: 'Strength',
};

interface Props {
  layer: DramaticLayer;
  duration: number;
  onEdit: (patch: Partial<DramaticLayer['el']>) => void;
}

export default function DramaticPanel({ layer, duration, onEdit }: Props) {
  const w = layer.el;

  return (
    <>
      <Section note={ABOUT[w.mode]}>
        <input
          className="ios-input cam-caps"
          value={w.text}
          placeholder="WORD"
          aria-label="Text"
          onChange={(e) => onEdit({ text: e.target.value })}
        />
        <Choice
          value={w.mode}
          options={MODES}
          onChange={(v) => onEdit({ mode: v, color: v === 'inverse' ? '#000000' : '#dcdcdc' })}
        />
        {w.mode !== 'reflection' && (
          <ColorField
            label={w.mode === 'inverse' ? 'Dim to' : 'Color'}
            value={w.color}
            onChange={(v) => onEdit({ color: v })}
          />
        )}
        <Slider
          label={STRENGTH[w.mode]}
          shown={`${Math.round(w.opacity * 100)}%`}
          min={0}
          max={1}
          step={0.05}
          value={w.opacity}
          onChange={(v) => onEdit({ opacity: v })}
        />
        <Slider
          label="Size"
          shown={`${w.sizeScale.toFixed(1)}×`}
          min={0.4}
          max={2.5}
          step={0.1}
          value={w.sizeScale}
          onChange={(v) => onEdit({ sizeScale: v })}
        />
      </Section>

      <Section title="Timing">
        <NumberField label="Starts at" min={0} max={Math.max(0, duration)} step={0.1} value={round2(w.start)} onChange={(v) => onEdit({ start: v })} />
        <NumberField label="On screen for" min={0.2} max={Math.max(0.2, duration)} step={0.1} value={round2(w.duration)} onChange={(v) => onEdit({ duration: v })} />
        <NumberField label="Fade in" min={0} max={Math.max(0, w.duration)} step={0.05} value={round2(w.fadeIn)} onChange={(v) => onEdit({ fadeIn: v })} />
        <NumberField label="Fade out" min={0} max={Math.max(0, w.duration)} step={0.05} value={round2(w.fadeOut)} onChange={(v) => onEdit({ fadeOut: v })} />
      </Section>
    </>
  );
}
