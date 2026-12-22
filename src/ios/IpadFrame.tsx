import type { ReactNode } from 'react';
import './ipadframe.css';

/**
 * The page the two video editors scroll. They used to draw a whole iPad around
 * themselves; now that they run on one, this is what was inside it.
 */
export default function IpadFrame({
  contentClassName = '',
  ariaLabel,
  children,
}: {
  orientation?: 'portrait' | 'landscape';
  contentClassName?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="editor-page" role="group" aria-label={ariaLabel}>
      <div className={`editor-scroll ${contentClassName}`}>{children}</div>
    </div>
  );
}
