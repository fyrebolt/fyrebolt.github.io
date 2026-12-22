// ===== Before there is anything to edit =====
//
// One thing to do, and the one decision worth making before doing it: what shape
// the video is going to be. The frame takes that shape as you choose.

import type { CSSProperties } from 'react';
import { Button, Segmented } from '../../ios';
import Glyph from '../../ios/Glyph';
import type { RatioKey } from '../types';
import { RATIO_LABELS } from './constants';

/** Width and height of each, all about the same size to look at. */
const SHAPE: Record<RatioKey, [w: number, h: number]> = {
  '9:16': [0.66, 1.16],
  '4:5': [0.8, 1],
  '1:1': [0.9, 0.9],
  original: [1.16, 0.7],
};

export default function StartScreen({
  ratio,
  onRatio,
  onFiles,
  onLibrary,
  onProject,
}: {
  ratio: RatioKey;
  onRatio: (r: RatioKey) => void;
  onFiles: () => void;
  onLibrary: () => void;
  onProject: () => void;
}) {
  const [w, h] = SHAPE[ratio];
  const about = RATIO_LABELS.find((r) => r.key === ratio)?.hint;
  return (
    <div className="cam-start">
      <div className="cam-start-stage">
        <button
          className="cam-start-frame"
          style={{ '--w': w, '--h': h } as CSSProperties}
          onClick={onFiles}
        >
          <i>
            <Glyph name="plus" size={28} weight={2.3} />
          </i>
          Add a Photo or Video
        </button>
      </div>
      <Segmented
        options={RATIO_LABELS.map((r) => ({ value: r.key, label: r.label }))}
        value={ratio}
        onChange={onRatio}
      />
      <p>{about}</p>
      <div className="cam-start-more">
        <Button variant="ghost" onClick={onLibrary}>
          From Library
        </Button>
        <Button variant="ghost" onClick={onProject}>
          Open a Project File
        </Button>
      </div>
    </div>
  );
}
