// ===== Exporting, and then the video =====
//
// Over the timeline and not over the picture: the export plays the whole thing
// through, and watching it is the best way to know how it is getting on.

import Glyph from '../../ios/Glyph';

export type ExportStage = 'idle' | 'recording' | 'preparing' | 'encoding';

const SAYS: Record<Exclude<ExportStage, 'idle'>, [title: string, note: string]> = {
  recording: [
    'Exporting',
    'It plays through once, at normal speed. Leave this open until it has finished.',
  ],
  preparing: ['Getting the MP4 encoder', 'This browser needs one to make an MP4. It’s only downloaded once.'],
  encoding: ['Converting to MP4', 'Nearly there.'],
};

export default function ExportCard({
  stage,
  progress,
  url,
  name,
  onCancel,
  onDone,
}: {
  stage: ExportStage;
  /** 0 to 1. */
  progress: number;
  /** Where the finished video is, once there is one. */
  url: string | null;
  name: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  if (stage === 'idle') {
    if (!url) return null;
    return (
      <div className="cam-export" role="status">
        <i className="cam-tick">
          <Glyph name="check" size={24} weight={3} />
        </i>
        <h2>Your video is ready</h2>
        <div className="cam-export-buttons">
          <button className="ios-btn" onClick={onDone}>
            Done
          </button>
          <a className="ios-btn ios-btn-primary" href={url} download={name}>
            <Glyph name="download" size={17} weight={2.3} />
            Save {name.endsWith('.mp4') ? 'MP4' : 'WebM'}
          </a>
        </div>
      </div>
    );
  }
  const [title, note] = SAYS[stage];
  const pct = Math.round(progress * 100);
  return (
    <div className="cam-export" role="status">
      <h2>
        {title}
        {stage !== 'preparing' && <output>{pct}%</output>}
      </h2>
      <div
        className="cam-progress"
        data-live={stage === 'recording' || undefined}
        data-waiting={stage === 'preparing' || undefined}
      >
        <i style={{ width: `${stage === 'preparing' ? 100 : pct}%` }} />
      </div>
      <p>{note}</p>
      <button className="ios-btn" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
