import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from 'react';
import { continuousPath } from './geometry';

interface SquircleProps {
  /** Corner radius in px. Infinity gives the app-icon shape. */
  radius?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /** Rendered element tag. */
  as?: 'div' | 'button' | 'a' | 'section' | 'li';
  onClick?: () => void;
  href?: string;
  title?: string;
  'aria-label'?: string;
}

/**
 * Clips its content to iOS's continuous corners. Re-measures on resize so the
 * clip always matches the box.
 */
export default function Squircle({
  radius = 28,
  className,
  style,
  children,
  as = 'div',
  onClick,
  href,
  title,
  'aria-label': ariaLabel,
}: SquircleProps) {
  const ref = useRef<HTMLElement>(null);
  const [clip, setClip] = useState<string>();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Measure the *layout* box, never getBoundingClientRect(): the rect is
    // scaled by any CSS transform in force (an app window on its way out of its
    // icon), while clip-path coordinates live in the element's own
    // untransformed space. Measuring the rect mid-flight bakes a too-small clip
    // onto a full-size tile, and nothing re-measures afterwards because the
    // layout box never actually changed.
    const update = (width: number, height: number) => {
      if (!width || !height) return;
      setClip(`path('${continuousPath(width, height, radius)}')`);
    };
    update(el.offsetWidth, el.offsetHeight);
    const ro = new ResizeObserver(([entry]) => {
      // borderBoxSize keeps sub-pixel precision; offsetWidth is integer-rounded.
      const box = entry?.borderBoxSize?.[0];
      if (box) update(box.inlineSize, box.blockSize);
      else update(el.offsetWidth, el.offsetHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [radius]);

  // `as` may be an anchor/button/etc.; keep the element type permissive so
  // href/onClick are valid without fighting per-tag prop unions.
  const Tag = as as ElementType;
  return (
    <Tag
      ref={ref}
      className={className}
      onClick={onClick}
      href={href}
      title={title}
      aria-label={ariaLabel}
      style={{
        clipPath: clip,
        WebkitClipPath: clip,
        // Once the real clip exists a border-radius underneath it would cut its
        // corners back into circles.
        borderRadius: clip ? 0 : undefined,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
