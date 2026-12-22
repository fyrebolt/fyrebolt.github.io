// ===== Where a clip is, on the picture and in time =====
//
// Moving, sizing and turning it are done on the picture itself, as for a sticker.
// This has what can't be: when it starts, what it is in front of, cropping for
// anyone who doesn't think to double-click, and the ways back out of all of that.

import Glyph from '../../../ios/Glyph';
import { Action, NumberField, Section } from '../ui';
import { round2 } from '../constants';
import type { VideoClip } from '../clips';

interface Props {
  clip: VideoClip;
  /** Crop-adjust mode is live for this clip. */
  cropping: boolean;
  /** The clip carries an explicit transform or crop (i.e. it has been placed). */
  placed: boolean;
  /** The clip carries an active, non-full crop. */
  cropped: boolean;
  /** A blank clip: no source, so nothing to crop. */
  blank: boolean;
  /** Any clip in the project has been pinned to an explicit base-clock position. */
  pinned: boolean;
  /** Where the clip currently starts on the base clock, and how long it runs. */
  start: number;
  length: number;
  /** Total base-clock span, for bounding the start field. */
  baseDuration: number;
  /** Paint order among clips: 1-based position from the bottom, and the count. */
  zIndex: number;
  clipCount: number;
  onMove: (baseStart: number) => void;
  onMoveZ: (dir: -1 | 1) => void;
  onReflow: () => void;
  onToggleCrop: () => void;
  onUncrop: () => void;
  onReset: () => void;
}

export default function ClipPlacementPanel({
  clip,
  cropping,
  placed,
  cropped,
  blank,
  pinned,
  start,
  length,
  baseDuration,
  zIndex,
  clipCount,
  onMove,
  onMoveZ,
  onReflow,
  onToggleCrop,
  onUncrop,
  onReset,
}: Props) {
  // The span grows as a clip is pushed later, so the cap is just today's total.
  const maxStart = Math.max(length, baseDuration);

  return (
    <>
      <Section
        title="Frame"
        note={
          blank
            ? 'Drag it on the picture to move it, or by a corner to resize it. A blank clip is plain black.'
            : 'Drag it on the picture to move it, or by a corner to resize it. Double-click to crop.'
        }
      >
        {/* Cropping picks part of the SOURCE, so it means nothing for a blank. */}
        {!blank && (
          <Action glyph="crop" on={cropping} onClick={onToggleCrop}>
            {cropping ? 'Done Cropping' : clip.kind === 'image' ? 'Crop Image' : 'Crop Clip'}
          </Action>
        )}
        {cropped && !blank && <Action onClick={onUncrop}>Remove Crop</Action>}
        {placed && <Action onClick={onReset}>Fill the Frame</Action>}
      </Section>

      <Section
        title="Order"
        note={
          pinned
            ? 'A clip you have moved keeps its place in time, whatever happens to the ones before it.'
            : 'Clips can overlap. Where they do, both play, one in front of the other.'
        }
      >
        <NumberField
          label="Starts at"
          min={0}
          max={round2(maxStart)}
          step={0.1}
          value={round2(start)}
          onChange={onMove}
        />
        {clipCount > 1 && (
          <div className="cam-row">
            <span>
              In front of
              <small>
                {zIndex === 1 ? 'Nothing' : zIndex === 2 ? '1 other clip' : `${zIndex - 1} other clips`}
              </small>
            </span>
            <span className="cam-stepper">
              <button
                aria-label="Send backward"
                title="Send backward"
                disabled={zIndex <= 1}
                onClick={() => onMoveZ(-1)}
              >
                <Glyph name="arrow-down" size={16} weight={2.2} />
              </button>
              <button
                aria-label="Bring forward"
                title="Bring forward"
                disabled={zIndex >= clipCount}
                onClick={() => onMoveZ(1)}
              >
                <Glyph name="arrow-up" size={16} weight={2.2} />
              </button>
            </span>
          </div>
        )}
        {pinned && <Action onClick={onReflow}>Lay All Clips End to End</Action>}
      </Section>
    </>
  );
}
