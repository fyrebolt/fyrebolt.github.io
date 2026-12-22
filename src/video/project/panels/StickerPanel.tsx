// ===== Settings for a sticker =====
// Where it is, how big and at what angle are all set on the picture; this has the
// timing, and the way into cropping for anyone who doesn't think to double-click.

import { Action, NumberField, Section } from '../ui';
import { round2 } from '../constants';
import type { StickerLayer } from '../types';

interface Props {
  layer: StickerLayer;
  duration: number;
  cropping: boolean;
  onEdit: (patch: Partial<StickerLayer['el']>) => void;
  onToggleCrop: () => void;
}

export default function StickerPanel({ layer, duration, cropping, onEdit, onToggleCrop }: Props) {
  const s = layer.el;
  const isVideo = s.source === 'video';

  return (
    <>
      <Section>
        <Action glyph="crop" on={cropping} onClick={onToggleCrop}>
          {cropping ? 'Done Cropping' : 'Crop'}
        </Action>
      </Section>
      <Section
        title="Timing"
        note={
          isVideo
            ? `The video is ${round2(s.clipDur)} s long and starts over if it is held for longer. It has no sound here.`
            : undefined
        }
      >
        <NumberField
          label="Starts at"
          min={0}
          max={round2(Math.max(0, (duration || 60) - 0.1))}
          step={0.1}
          value={round2(s.start)}
          onChange={(v) => onEdit({ start: v })}
        />
        <NumberField
          label="On screen for"
          min={0.1}
          max={Math.max(0.1, duration || 60)}
          step={0.1}
          value={round2(s.hold)}
          onChange={(v) => onEdit({ hold: v })}
        />
      </Section>
    </>
  );
}
