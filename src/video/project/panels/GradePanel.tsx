// ===== Color: ready-made looks, plus brightness, contrast and saturation =====
//
// Used for one clip's grade and for the whole project's. A look is only those three
// numbers filled in (no LUT), so picking one leaves you with something to adjust.
// Dragging a slider is one undo step; picking a look or resetting is another.

import { Action, ChoiceGrid, Section, Slider } from '../ui';
import type { ColorGrade } from '../grade';
import {
  GRADE_PRESETS,
  GRADE_MIN,
  GRADE_MAX,
  NEUTRAL_GRADE,
  clampGrade,
  isNeutralGrade,
  matchPreset,
} from '../grade';

interface Props {
  grade: ColorGrade;
  note?: string;
  /** Patch the grade. `discrete` seals a one-shot action as its own undo entry. */
  onChange: (grade: ColorGrade, discrete?: boolean) => void;
}

const LOOKS = GRADE_PRESETS.map((p) => ({ key: p.id as string, label: p.label }));

const CHANNELS: Array<{ label: string; key: keyof ColorGrade }> = [
  { label: 'Brightness', key: 'brightness' },
  { label: 'Contrast', key: 'contrast' },
  { label: 'Saturation', key: 'saturation' },
];

export default function GradePanel({ grade, note, onChange }: Props) {
  return (
    <Section title="Color" note={note}>
      <ChoiceGrid
        cols={3}
        value={matchPreset(grade) ?? ''}
        options={LOOKS}
        onChange={(id) => {
          const look = GRADE_PRESETS.find((p) => p.id === id);
          if (look) onChange({ ...look.grade }, true);
        }}
      />
      {CHANNELS.map((ch) => (
        <Slider
          key={ch.key}
          label={ch.label}
          shown={`${Math.round(grade[ch.key] * 100)}%`}
          min={GRADE_MIN}
          max={GRADE_MAX}
          step={0.01}
          value={grade[ch.key]}
          onChange={(v) => onChange({ ...grade, [ch.key]: clampGrade(v) })}
        />
      ))}
      {!isNeutralGrade(grade) && (
        <Action onClick={() => onChange({ ...NEUTRAL_GRADE }, true)}>Reset</Action>
      )}
    </Section>
  );
}
