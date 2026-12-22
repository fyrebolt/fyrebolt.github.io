// ===== The controls the inspector is made of =====

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Slider as Track, Switch } from '../../ios';
import Glyph, { type GlyphName } from '../../ios/Glyph';
import { round2 } from './constants';

/** A card of controls that belong together, with their name over it. */
export function Section({
  title,
  note,
  children,
}: {
  title?: string;
  /** Anything worth explaining, underneath. */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="cam-section">
      {title && <h3>{title}</h3>}
      <div className="cam-card">{children}</div>
      {note && <p className="cam-note">{note}</p>}
    </section>
  );
}

/** Small print. */
export function Note({ warn, children }: { warn?: boolean; children: ReactNode }) {
  return (
    <p className="cam-note" data-warn={warn || undefined}>
      {children}
    </p>
  );
}

/** A control under its name, with what it is set to at the far end. */
export function Field({
  label,
  shown,
  children,
}: {
  label: string;
  shown?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="cam-field">
      <header>
        <span>{label}</span>
        {shown !== undefined && <output>{shown}</output>}
      </header>
      {children}
    </div>
  );
}

/** A control small enough to go on the same line as its name. */
export function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="cam-row">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

export function Slider({
  label,
  shown,
  exact,
  min,
  max,
  step,
  value,
  hint,
  onChange,
}: {
  label: string;
  /** The value, as people would write it. */
  shown?: string;
  /** The value can be typed as well, in this unit. */
  exact?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
  onChange: (v: number) => void;
}) {
  const typed = exact !== undefined && (
    <span className="cam-measure">
      <NumberInput {...{ min, max, step, onChange }} value={round2(value)} aria-label={label} />
      <i>{exact}</i>
    </span>
  );
  return (
    <Field label={label} shown={typed || shown}>
      <Track
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <Note>{hint}</Note>}
    </Field>
  );
}

interface NumberProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}

/**
 * A box to type a number in. Every number that is allowed takes effect as it is
 * typed; one that isn't, like the "0" on the way to "0.5", waits in the box until
 * you leave it, and is then brought into range.
 */
export function NumberInput({
  min,
  max,
  step,
  value,
  onChange,
  'aria-label': label,
}: NumberProps & { 'aria-label'?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      className="cam-number"
      inputMode="decimal"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={draft ?? value}
      onChange={(e) => {
        const n = e.target.valueAsNumber;
        setDraft(e.target.value);
        if (n >= min && n <= max) onChange(n);
      }}
      onBlur={() => {
        const n = parseFloat(draft ?? '');
        if (Number.isFinite(n) && (n < min || n > max)) onChange(Math.max(min, Math.min(max, n)));
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

export function NumberField({
  label,
  unit = 's',
  hint,
  ...rest
}: NumberProps & { label: string; unit?: string; hint?: ReactNode }) {
  return (
    <Row label={label} hint={hint}>
      <span className="cam-measure">
        <NumberInput {...rest} />
        {unit && <i>{unit}</i>}
      </span>
    </Row>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  // Not a <Row>: the switch is already a label, and one label can't hold another.
  return (
    <div className="cam-row">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <Switch checked={checked} onChange={onChange} aria-label={label} />
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Row label={label}>
      <input
        type="color"
        className="cam-well"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Row>
  );
}

export function Picker<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <Row label={label}>
      <span className="cam-picker">
        <select
          value={value}
          onChange={(e) => {
            const o = options[e.target.selectedIndex];
            if (o) onChange(o.key);
          }}
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
        <Glyph name="chevron-down" size={14} weight={2.4} />
      </span>
    </Row>
  );
}

interface Option<T extends string> {
  key: T;
  label: string;
  hint?: string;
  glyph?: GlyphName;
}

/** One of a few, side by side. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
}) {
  const buttons = (
    <div className="ios-segmented cam-choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.key}
          aria-pressed={o.key === value}
          aria-label={o.glyph ? o.label : undefined}
          title={o.glyph ? o.label : undefined}
          onClick={() => onChange(o.key)}
        >
          {o.glyph ? <Glyph name={o.glyph} size={16} /> : o.label}
        </button>
      ))}
    </div>
  );
  return label ? <Field label={label}>{buttons}</Field> : buttons;
}

/** One of several, each with something to say for itself. */
export function ChoiceGrid<T extends string>({
  cols = 3,
  value,
  options,
  onChange,
}: {
  cols?: number;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="cam-tiles" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.key} aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
          {o.glyph && <Glyph name={o.glyph} size={19} />}
          <b>{o.label}</b>
          {o.hint && <small>{o.hint}</small>}
        </button>
      ))}
    </div>
  );
}

/** A button as wide as the card, or as the half of one it is given. */
export function Action({
  glyph,
  danger,
  on,
  children,
  ...rest
}: {
  glyph?: GlyphName;
  danger?: boolean;
  /** It is a mode, and this is it. */
  on?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className="cam-action"
      data-danger={danger || undefined}
      aria-pressed={on}
      {...rest}
    >
      {glyph && <Glyph name={glyph} size={16} weight={2.2} />}
      {children}
    </button>
  );
}

/** Two actions to a line. */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="cam-actions">{children}</div>;
}

/** A name being changed, in place. Return keeps the new one, Escape the old. */
export function Rename({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const [text, setText] = useState(name);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <input
      ref={input}
      className="ios-input"
      value={text}
      aria-label="Name"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const to = text.trim();
        onDone(cancelled.current || !to || to === name ? null : to);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancelled.current = true;
        else if (e.key !== 'Enter') return;
        // Otherwise whatever this is in would take the Escape as meant for it.
        e.stopPropagation();
        e.currentTarget.blur();
      }}
    />
  );
}
