// ===== Settings for a sketch: the pad, the pen and how it is replayed =====
// The layer is the drawing, so the pad always takes more strokes. Where it goes on
// the picture is set there, with the box around it.

import { Action, Actions, ColorField, NumberField, Section, Slider, Toggle } from '../ui';
import { round2 } from '../constants';
import SketchPad from '../../sketch/SketchPad';
import type { SketchStroke } from '../../sketch/types';
import type { SketchLayer } from '../types';

export interface Pen {
  color: string;
  width: number;
  smoothness: number;
}

interface Props {
  layer: SketchLayer;
  pen: Pen;
  onPen: (patch: Partial<Pen>) => void;
  onCommitStroke: (s: SketchStroke) => void;
  onUndoStroke: () => void;
  onClearStrokes: () => void;
  onEdit: (patch: Partial<SketchLayer['el']>) => void;
}

export default function SketchPanel({
  layer,
  pen,
  onPen,
  onCommitStroke,
  onUndoStroke,
  onClearStrokes,
  onEdit,
}: Props) {
  const el = layer.el;
  const hasStrokes = el.strokes.length > 0;

  return (
    <>
      <Section>
        <SketchPad
          strokes={el.strokes}
          padAspect={el.padAspect}
          editable
          pen={pen}
          onCommitStroke={onCommitStroke}
          animationDur={el.animationDur}
          tracer={el.tracer}
        />
        <Actions>
          <Action glyph="undo-2" onClick={onUndoStroke} disabled={!hasStrokes}>
            Undo Stroke
          </Action>
          <Action glyph="trash-2" onClick={onClearStrokes} disabled={!hasStrokes}>
            Clear
          </Action>
        </Actions>
      </Section>

      <Section title="Pen" note="For the next stroke. The ones already drawn keep their own.">
        <ColorField label="Color" value={pen.color} onChange={(v) => onPen({ color: v })} />
        <Slider
          label="Width"
          shown={`${Math.round(pen.width * 1000)}`}
          min={0.006}
          max={0.06}
          step={0.002}
          value={pen.width}
          onChange={(v) => onPen({ width: v })}
        />
        <Slider
          label="Smoothness"
          shown={pen.smoothness <= 0.01 ? 'Pixelated' : `${Math.round(pen.smoothness * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={pen.smoothness}
          onChange={(v) => onPen({ smoothness: v })}
        />
      </Section>

      <Section
        title="Replay"
        note={el.animationDur === 0 ? 'At 0 seconds the finished drawing is simply there.' : undefined}
      >
        <NumberField
          label="Drawn over"
          min={0}
          max={60}
          step={0.1}
          value={round2(el.animationDur)}
          onChange={(v) => onEdit({ animationDur: v })}
        />
        <NumberField
          label="Then stays for"
          min={0.2}
          max={60}
          step={0.1}
          value={round2(el.freezeDur)}
          onChange={(v) => onEdit({ freezeDur: v })}
        />
        <Toggle label="Show the pencil" checked={el.tracer} onChange={(v) => onEdit({ tracer: v })} />
        <Toggle label="Pencil sound" checked={el.sound} onChange={(v) => onEdit({ sound: v })} />
      </Section>
    </>
  );
}
