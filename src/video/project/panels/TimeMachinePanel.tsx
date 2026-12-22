// ===== Settings for the Time Machine: presets for the free-form speed curve =====
//
// The curve itself is edited in its lane on the timeline (SpeedCurveRow), the same
// way as a clip's volume. This adds what is quicker from a button: regions dropped
// at the playhead, and an exact speed for the selected point.

import { Action, Actions, Section, Slider, Toggle } from '../ui';
import { round2 } from '../constants';
import { FREEZE_EPS, MAX_SPEED } from '../../timemachine/types';
import type { TimeMachineLayer } from '../types';

function speedLabel(speed: number): string {
  return speed <= FREEZE_EPS ? 'Frozen' : `${round2(speed)}×`;
}

interface Props {
  layer: TimeMachineLayer;
  selectedIdx: number | null;
  /** Drop a localised region (leading 1× → held `speed` → trailing 1×) at the playhead. */
  onAddRegion: (speed: number) => void;
  onSetPointSpeed: (idx: number, speed: number) => void;
  onRemovePoint: (idx: number) => void;
  onClear: () => void;
  onEditLayer: (patch: Partial<TimeMachineLayer>) => void;
}

export default function TimeMachinePanel({
  layer,
  selectedIdx,
  onAddRegion,
  onSetPointSpeed,
  onRemovePoint,
  onClear,
  onEditLayer,
}: Props) {
  const points = layer.points;
  const selected = selectedIdx !== null && selectedIdx < points.length ? points[selectedIdx] : null;

  return (
    <>
      <Section
        title="From the playhead"
        note="Or draw it: click the lane on the timeline to add a point, then drag it up or down for speed and sideways for time."
      >
        <Actions>
          <Action onClick={() => onAddRegion(0.4)}>Slow Motion</Action>
          <Action onClick={() => onAddRegion(2)}>Speed Up</Action>
          <Action onClick={() => onAddRegion(0)}>Freeze</Action>
          <Action onClick={() => onAddRegion(1)}>Normal</Action>
        </Actions>
        <Toggle
          label="Whoosh"
          hint="As each slow or repeated part begins"
          checked={layer.whoosh}
          onChange={(v) => onEditLayer({ whoosh: v })}
        />
        {points.length > 0 && <Action onClick={onClear}>Clear Curve</Action>}
      </Section>

      {selected && selectedIdx !== null && (
        <Section title={`Point at ${selected.t.toFixed(2)} s`}>
          <Slider
            label="Speed"
            shown={speedLabel(selected.speed)}
            min={0}
            max={MAX_SPEED}
            step={0.05}
            value={selected.speed}
            onChange={(v) => onSetPointSpeed(selectedIdx, v)}
          />
          <Actions>
            <Action onClick={() => onSetPointSpeed(selectedIdx, 0)}>Freeze</Action>
            <Action onClick={() => onSetPointSpeed(selectedIdx, 1)}>Normal</Action>
          </Actions>
          <Action danger onClick={() => onRemovePoint(selectedIdx)}>
            Remove Point
          </Action>
        </Section>
      )}
    </>
  );
}
