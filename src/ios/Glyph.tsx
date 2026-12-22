import type { CSSProperties } from 'react';
import { GLYPHS, type GlyphName } from './glyphs';

export type { GlyphName } from './glyphs';

/**
 * A line icon, sized in ems so it sits with the text beside it. Purely visual:
 * whatever it is on has to carry the name.
 */
export default function Glyph({
  name,
  size = '1.2em',
  weight = 2,
  filled = false,
  className,
  style,
}: {
  name: GlyphName;
  size?: number | string;
  /** Stroke width, on a 24-unit square. */
  weight?: number;
  filled?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={{ flex: 'none', ...style }}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={GLYPHS[name]} />
    </svg>
  );
}
