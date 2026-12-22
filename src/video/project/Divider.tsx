// ===== The top edge of the timeline, which makes it taller or shorter =====

import { useRef } from 'react';

const STEP = 24;

export default function Divider({
  height,
  onHeight,
}: {
  height: number;
  onHeight: (px: number) => void;
}) {
  const from = useRef<{ y: number; height: number } | null>(null);
  return (
    <div
      className="cam-divider"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Timeline height"
      aria-valuenow={Math.round(height)}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { y: e.clientY, height };
      }}
      onPointerMove={(e) => {
        if (from.current) onHeight(from.current.height + from.current.y - e.clientY);
      }}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onKeyDown={(e) => {
        const by = e.key === 'ArrowUp' ? STEP : e.key === 'ArrowDown' ? -STEP : 0;
        if (!by) return;
        // Or they would move the playhead as well.
        e.stopPropagation();
        e.preventDefault();
        onHeight(height + by);
      }}
    />
  );
}
