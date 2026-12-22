// ===== Settings for a highlighter: colour, size and the sweep =====
// It is moved and stretched on the picture itself.

import { ColorField, NumberField, Section, Slider } from '../ui';
import { round2 } from '../constants';
import type { HighlighterLayer } from '../types';

interface Props {
  layer: HighlighterLayer;
  duration: number;
  onEdit: (patch: Partial<HighlighterLayer['el']>) => void;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function HighlighterPanel({ layer, duration, onEdit }: Props) {
  const h = layer.el;
  const hold = Math.max(0, h.duration - h.sweepIn - h.sweepOut);

  return (
    <>
      <Section>
        <ColorField label="Color" value={h.color} onChange={(v) => onEdit({ color: v })} />
        <Slider label="Opacity" shown={pct(h.opacity)} min={0.05} max={1} step={0.05} value={h.opacity} onChange={(v) => onEdit({ opacity: v })} />
        <Slider label="Width" shown={pct(h.w)} min={0.02} max={1} step={0.01} value={h.w} onChange={(v) => onEdit({ w: Math.min(v, 1 - h.x) })} />
        <Slider label="Height" shown={pct(h.h)} min={0.02} max={1} step={0.01} value={h.h} onChange={(v) => onEdit({ h: Math.min(v, 1 - h.y) })} />
      </Section>

      <Section title="Timing" note={`Stays put for ${round2(hold)} s between the two sweeps.`}>
        <NumberField
          label="On screen for"
          min={0.2}
          max={Math.max(0.2, duration || 60)}
          step={0.1}
          value={round2(h.duration)}
          onChange={(v) =>
            onEdit({
              duration: v,
              sweepIn: Math.min(h.sweepIn, v),
              sweepOut: Math.min(h.sweepOut, Math.max(0, v - Math.min(h.sweepIn, v))),
            })
          }
        />
        <NumberField
          label="Sweep in"
          min={0}
          max={round2(h.duration - h.sweepOut)}
          step={0.05}
          value={round2(h.sweepIn)}
          onChange={(v) => onEdit({ sweepIn: v })}
        />
        <NumberField
          label="Sweep out"
          min={0}
          max={round2(h.duration - h.sweepIn)}
          step={0.05}
          value={round2(h.sweepOut)}
          onChange={(v) => onEdit({ sweepOut: v })}
        />
      </Section>
    </>
  );
}
