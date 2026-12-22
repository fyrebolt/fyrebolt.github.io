// ===== The markers on the timeline, as a list =====
//
// The pins are for placing and seeing; this is for naming, recoloring and jumping
// between them. Both edit the same Project.markers array.

import Glyph from '../../../ios/Glyph';
import type { Marker } from '../markers';
import { MARKER_COLORS, MARKER_LABEL_MAX, sortedMarkers } from '../markers';
import { Action, NumberField, Section } from '../ui';

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

interface Props {
  markers: Marker[];
  /** Output length — caps how far a marker's time field can be typed. */
  duration: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** `discrete` seals the change as its own undo entry (all edits here are). */
  onEdit: (id: string, patch: Partial<Marker>, discrete?: boolean) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

export default function MarkerPanel({
  markers,
  duration,
  selectedId,
  onSelect,
  onEdit,
  onRemove,
  onAdd,
}: Props) {
  const list = sortedMarkers(markers);
  return (
    <Section title="Markers" note="Everything on the timeline snaps to them.">
      {list.length > 0 && (
        <div className="cam-list">
          {list.map((m) =>
            m.id === selectedId ? (
              <div key={m.id} className="cam-open">
                <input
                  className="ios-input"
                  value={m.label}
                  maxLength={MARKER_LABEL_MAX}
                  placeholder="Name"
                  aria-label="Marker name"
                  onChange={(e) => onEdit(m.id, { label: e.target.value }, true)}
                />
                <div className="cam-dots" role="group" aria-label="Color">
                  {MARKER_COLORS.map((c) => (
                    <button
                      key={c}
                      aria-pressed={m.color === c}
                      aria-label={`Color ${c}`}
                      style={{ background: c }}
                      onClick={() => onEdit(m.id, { color: c }, true)}
                    />
                  ))}
                </div>
                <NumberField
                  label="At"
                  min={0}
                  max={Math.max(0, duration)}
                  step={0.01}
                  value={Number(m.t.toFixed(2))}
                  onChange={(v) => onEdit(m.id, { t: v }, true)}
                />
                <Action danger onClick={() => onRemove(m.id)}>
                  Remove Marker
                </Action>
              </div>
            ) : (
              <button key={m.id} onClick={() => onSelect(m.id)}>
                <span style={{ color: m.color, display: 'grid' }}>
                  <Glyph name="bookmark" size={15} filled />
                </span>
                <span>{m.label || 'Marker'}</span>
                <small>{fmt(m.t)}</small>
              </button>
            ),
          )}
        </div>
      )}
      <Action glyph="plus" onClick={onAdd}>
        Add at Playhead
      </Action>
    </Section>
  );
}
