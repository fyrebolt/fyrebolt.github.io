// ===== Shared iOS component set =====
// One restyled base kit reused by the home screen, the apps, and the video
// editor so the whole site reads as a single design language.

import type {
  ButtonHTMLAttributes,
  CSSProperties,
  InputHTMLAttributes,
  ReactNode,
  Ref,
} from 'react';
import Glyph from './Glyph';
import Squircle from './Squircle';

export { default as Squircle } from './Squircle';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export function Button({
  variant = 'secondary',
  className = '',
  children,
  ...rest
}: { variant?: ButtonVariant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = variant === 'primary' ? 'ios-btn-primary' : variant === 'ghost' ? 'ios-btn-ghost' : '';
  return (
    <button className={`ios-btn ${v} ${className}`} {...rest}>
      {children}
    </button>
  );
}

/**
 * A titled block on a page, laid out the way Settings does it: the name above,
 * the contents in a card, anything worth explaining underneath.
 */
export function Group({
  title,
  action,
  note,
  flush = false,
  className = '',
  ref,
  children,
}: {
  title?: ReactNode;
  /** Sits at the far end of the title. */
  action?: ReactNode;
  note?: ReactNode;
  /** For rows (`.ios-row`), which bring their own padding. */
  flush?: boolean;
  className?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <section className={`ios-group ${className}`} ref={ref}>
      {(title || action) && (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      <div className="ios-card" data-flush={flush || undefined}>
        {children}
      </div>
      {note && <p className="ios-group-note">{note}</p>}
    </section>
  );
}

/** The way back from a pushed page, named after where it goes. */
export function Back({ to, onClick }: { to: string; onClick: () => void }) {
  return (
    <button className="nav-back" onClick={onClick} aria-label={`Back to ${to}`}>
      <Glyph name="chevron-left" size={25} weight={2.2} />
      <span>{to}</span>
    </button>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Search',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="ios-search">
      <Glyph name="search" size={17} weight={2.2} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" aria-label="Clear" onClick={() => onChange('')}>
          <Glyph name="x" size={11} weight={3.6} />
        </button>
      )}
    </label>
  );
}

/** iOS switch — a drop-in replacement for a checkbox. */
export function Switch({
  checked,
  onChange,
  disabled,
  'aria-label': ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  return (
    <label className="ios-switch">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="track" aria-hidden />
      <span className="knob" aria-hidden />
    </label>
  );
}

export function Slider({ className = '', style, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const [min, max] = [Number(rest.min ?? 0), Number(rest.max ?? 100)];
  // Where the thumb is, allowing for it stopping at the ends and not half off them.
  const at = (Number(rest.value ?? min) - min) / Math.max(1e-9, max - min);
  return (
    <input
      type="range"
      {...rest}
      className={`ios-slider ${className}`}
      style={{ '--at': `calc(12px + ${at.toFixed(4)} * (100% - 24px))`, ...style } as CSSProperties}
    />
  );
}

/** iOS segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: Array<{ value: T; label: ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={`ios-segmented ${className}`} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Frosted-glass squircle surface for bars, docks and panels. */
export function GlassPanel({
  radius = 26,
  className = '',
  style,
  children,
}: {
  radius?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <Squircle radius={radius} className={`ios-glass ${className}`} style={style}>
      {children}
    </Squircle>
  );
}

/** Solid elevated squircle card. */
export function Card({
  radius = 24,
  className = '',
  style,
  children,
  onClick,
}: {
  radius?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Squircle radius={radius} className={`ios-card ${className}`} style={style} onClick={onClick}>
      {children}
    </Squircle>
  );
}
