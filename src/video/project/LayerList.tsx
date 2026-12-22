// ===== Every layer there is, front to back =====
//
// Hidden ones and locked ones too: this is where they are shown and unlocked again.

import Glyph from '../../ios/Glyph';
import { kindOf, layerLabel } from './kinds';
import type { Layer } from './types';
import { Section } from './ui';

export default function LayerList({
  layers,
  onSelect,
  onToggle,
}: {
  /** In the order they are drawn on the timeline. */
  layers: Layer[];
  onSelect: (id: string) => void;
  onToggle: (id: string, flag: 'hidden' | 'locked') => void;
}) {
  return (
    <Section title="Layers">
      <div className="cam-layers">
        {layers.map((l) => {
          const kind = kindOf(l);
          const label = layerLabel(l);
          return (
            <div key={l.id} data-hidden={l.hidden || undefined}>
              <button onClick={() => onSelect(l.id)}>
                <i className="cam-kind" data-tint={kind.tint}>
                  <Glyph name={kind.glyph} size={16} weight={2.1} />
                </i>
                <span>{label}</span>
              </button>
              <button
                className="cam-tool"
                data-on={l.locked || undefined}
                aria-label={l.locked ? `Unlock ${label}` : `Lock ${label}`}
                title={l.locked ? 'Unlock' : 'Lock'}
                onClick={() => onToggle(l.id, 'locked')}
              >
                <Glyph name={l.locked ? 'lock' : 'lock-open'} size={16} />
              </button>
              <button
                className="cam-tool"
                data-on={l.hidden || undefined}
                aria-label={l.hidden ? `Show ${label}` : `Hide ${label}`}
                title={l.hidden ? 'Show' : 'Hide'}
                onClick={() => onToggle(l.id, 'hidden')}
              >
                <Glyph name={l.hidden ? 'eye-off' : 'eye'} size={17} />
              </button>
            </div>
          );
        })}
      </div>
    </Section>
  );
}
