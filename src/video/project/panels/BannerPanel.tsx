// ===== Settings for an entrance banner =====
// Timings are in seconds, the timeline's unit.

import { Choice, ColorField, Note, NumberField, Section, Slider, Toggle } from '../ui';
import { round2 } from '../constants';
import type { BannerPosition, BannerStyle } from '../../types';
import type { BannerLayer } from '../types';

const POSITIONS: { key: BannerPosition; label: string }[] = [
  { key: 'top', label: 'Top' },
  { key: 'middle', label: 'Middle' },
  { key: 'lower', label: 'Lower' },
  { key: 'bottom', label: 'Bottom' },
];

const EFFECTS: { key: 'glow' | 'metallic' | 'speedLines' | 'chevrons' | 'scanlines'; label: string }[] =
  [
    { key: 'glow', label: 'Glowing border' },
    { key: 'metallic', label: 'Metallic sheen' },
    { key: 'speedLines', label: 'Speed lines' },
    { key: 'chevrons', label: 'Chevrons' },
    { key: 'scanlines', label: 'Scan lines' },
  ];

interface Props {
  layer: BannerLayer;
  duration: number;
  /** Set when the last freeze/hold edit was clamped to avoid an overlap. */
  conflict?: string | null;
  onEdit: (patch: Partial<BannerLayer>) => void;
  onEditStyle: (patch: Partial<BannerStyle>) => void;
}

function Seconds(p: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return <Slider {...p} shown={`${p.value.toFixed(2)} s`} />;
}

export default function BannerPanel({ layer, duration, conflict, onEdit, onEditStyle }: Props) {
  const s = layer.style;
  return (
    <>
      <Section>
        <input
          type="text"
          className="ios-input"
          value={s.name}
          maxLength={24}
          placeholder="Name"
          aria-label="Name"
          onChange={(e) => onEditStyle({ name: e.target.value })}
        />
        <input
          type="text"
          className="ios-input"
          value={s.tagline}
          maxLength={32}
          placeholder="Tagline"
          aria-label="Tagline"
          onChange={(e) => onEditStyle({ tagline: e.target.value })}
        />
        <Choice
          label="Position"
          value={layer.position}
          options={POSITIONS}
          onChange={(v) => onEdit({ position: v })}
        />
      </Section>

      <Section title="Color">
        <ColorField label="Base" value={s.primary} onChange={(v) => onEditStyle({ primary: v })} />
        <ColorField label="Accent" value={s.accent} onChange={(v) => onEditStyle({ accent: v })} />
        <ColorField label="Text" value={s.text} onChange={(v) => onEditStyle({ text: v })} />
      </Section>

      <Section title="Effects">
        {EFFECTS.map((e) => (
          <Toggle
            key={e.key}
            label={e.label}
            checked={!!s[e.key]}
            onChange={(v) => onEditStyle({ [e.key]: v })}
          />
        ))}
      </Section>

      <Section
        title="Timing"
        note="Everything freezes at this point while the banner is up. You can drag it on the timeline too."
      >
        {conflict && <Note warn>{conflict}</Note>}
        <NumberField
          label="Freezes at"
          min={0}
          max={Math.max(0, duration)}
          step={0.05}
          value={round2(layer.freeze)}
          onChange={(v) => onEdit({ freeze: v })}
        />
        <Seconds label="Slide in" value={layer.slideIn} min={0.1} max={1.2} step={0.02} onChange={(v) => onEdit({ slideIn: v })} />
        <Seconds label="Hold" value={layer.hold} min={0.2} max={4} step={0.05} onChange={(v) => onEdit({ hold: v })} />
        <Seconds label="Fade out" value={layer.fadeOut} min={0.1} max={1.2} step={0.02} onChange={(v) => onEdit({ fadeOut: v })} />
        <Toggle
          label="Slash sound"
          hint="A hit as the banner locks into place"
          checked={layer.sfx}
          onChange={(v) => onEdit({ sfx: v })}
        />
      </Section>
    </>
  );
}
