// ===== Settings for the zoom track, and for whichever of its keyframes is selected =====

import { Action, Actions, NumberField, Section, Toggle } from '../ui';
import { round2 } from '../constants';
import type { RatioKey } from '../../types';
import type { ZoomKeyframe, ZoomRect } from '../../zoom/types';
import { FULL_RECT, sortedZooms } from '../../zoom/types';
import { defaultZoomRect } from '../../zoom/defaultRect';
import type { ZoomLayer } from '../types';

interface Props {
  layer: ZoomLayer;
  duration: number;
  ratio: RatioKey;
  srcDims: { w: number; h: number };
  selectedKfId: string | null;
  onAddKeyframe: (rect: ZoomRect) => void;
  onSelectKf: (kfId: string) => void;
  onEditKf: (kfId: string, patch: Partial<ZoomKeyframe>) => void;
  onRemoveKf: (kfId: string) => void;
}

export default function ZoomPanel({
  layer,
  duration,
  ratio,
  srcDims,
  selectedKfId,
  onAddKeyframe,
  onSelectKf,
  onEditKf,
  onRemoveKf,
}: Props) {
  const sorted = sortedZooms(layer.keyframes);
  const selected = layer.keyframes.find((k) => k.id === selectedKfId) ?? null;

  return (
    <>
      <Section note="Each zoom starts from where the last one left off. Zoom out to get the whole frame back.">
        <Actions>
          <Action glyph="zoom-in" onClick={() => onAddKeyframe(defaultZoomRect(srcDims.w, srcDims.h, ratio))}>
            Zoom In
          </Action>
          <Action glyph="zoom-out" onClick={() => onAddKeyframe({ ...FULL_RECT })}>
            Zoom Out
          </Action>
        </Actions>
        {sorted.length > 0 && (
          <div className="cam-words">
            {sorted.map((kf, i) => (
              <button key={kf.id} aria-pressed={kf.id === selectedKfId} onClick={() => onSelectKf(kf.id)}>
                {i + 1} · {kf.start.toFixed(1)} s
              </button>
            ))}
          </div>
        )}
      </Section>

      {selected && (
        <Section title={`Zoom ${sorted.indexOf(selected) + 1}`} note="Drag the box over the picture to choose what fills the frame.">
          <NumberField
            label="Starts at"
            min={0}
            max={Math.max(0, duration)}
            step={0.1}
            value={round2(selected.start)}
            onChange={(v) => onEditKf(selected.id, { start: v })}
          />
          <NumberField
            label="Takes"
            min={0.1}
            max={Math.max(0.1, duration)}
            step={0.1}
            value={round2(selected.duration)}
            onChange={(v) => onEditKf(selected.id, { duration: v })}
          />
          <Actions>
            <Action onClick={() => onEditKf(selected.id, { rect: defaultZoomRect(srcDims.w, srcDims.h, ratio) })}>
              Match Format
            </Action>
            <Action onClick={() => onEditKf(selected.id, { rect: { ...FULL_RECT } })}>Whole Frame</Action>
          </Actions>
          <Toggle label="Whoosh" checked={selected.whoosh} onChange={(v) => onEditKf(selected.id, { whoosh: v })} />
          <Action danger onClick={() => onRemoveKf(selected.id)}>
            Remove Zoom
          </Action>
        </Section>
      )}
    </>
  );
}
