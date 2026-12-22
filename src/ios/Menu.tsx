import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../os/hooks';
import Glyph, { type GlyphName } from './Glyph';
import './menu.css';

/** Puts the menu an item is in away. */
const Dismiss = createContext<() => void>(() => {});

/** A button that opens a menu next to itself. */
export default function Menu({
  label,
  title,
  className = 'ios-btn',
  disabled,
  children,
}: {
  label: ReactNode;
  /** What it is for. Needed when the label is only a picture. */
  title?: string;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<'pointer' | 'keyboard' | null>(null);
  const { overlay } = useApp();
  return (
    <>
      <button
        ref={button}
        className={className}
        disabled={disabled}
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open !== null}
        onClick={(e) => setOpen(e.detail === 0 ? 'keyboard' : 'pointer')}
      >
        {label}
      </button>
      {open && overlay && (
        <Popover
          anchor={button}
          into={overlay}
          focusFirst={open === 'keyboard'}
          onClose={() => {
            // Unless what was chosen has moved it on somewhere, a name to edit say.
            const at = document.activeElement;
            if (!at || at === document.body || at.closest('.menu')) {
              button.current?.focus({ preventScroll: true });
            }
            setOpen(null);
          }}
        >
          {children}
        </Popover>
      )}
    </>
  );
}

/** The gap between a menu and what it came out of, and the edges it keeps off. */
const GAP = 8;
const EDGE = 10;

/**
 * The menu itself: out of `anchor`, above or below it, wherever there is more
 * room. Touching anything else puts it away and does nothing more, as iOS does.
 */
export function Popover({
  anchor,
  into,
  focusFirst = false,
  onClose,
  children,
}: {
  anchor: RefObject<HTMLElement | null>;
  into: HTMLElement;
  focusFirst?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const dismiss = useCallback(() => setLeaving(true), []);

  useLayoutEffect(() => {
    const el = menu.current;
    const from = anchor.current?.getBoundingClientRect();
    if (!el || !from) return;
    const box = into.getBoundingClientRect();
    const top = Math.max(EDGE, parseFloat(getComputedStyle(into).getPropertyValue('--status')) || 0);
    const over = from.top - box.top - top - GAP;
    const under = box.bottom - from.bottom - EDGE - GAP;
    const up = el.offsetHeight > under && over > under;
    const width = el.offsetWidth;
    const middle = from.left + from.width / 2 - box.left;
    // Lined up with whichever end of the button is nearer its side of the screen.
    const want = middle > box.width / 2 ? from.right - box.left - width : from.left - box.left;
    const left = Math.max(EDGE, Math.min(box.width - width - EDGE, want));
    el.style.left = `${left}px`;
    if (up) el.style.bottom = `${box.bottom - from.top + GAP}px`;
    else el.style.top = `${from.bottom - box.top + GAP}px`;
    el.style.maxHeight = `${up ? over : under}px`;
    el.style.transformOrigin = `${middle - left}px ${up ? '100%' : '0'}`;
    (focusFirst ? items(el)[0] : el)?.focus({ preventScroll: true });
  }, [anchor, into, focusFirst]);

  // While it is up it has the keyboard to itself: the app must not also act on
  // the arrows that move through it, or on the Escape that closes it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = menu.current;
      if (!el) return;
      e.stopPropagation();
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        setLeaving(true);
        return;
      }
      const all = items(el);
      const at = all.indexOf(document.activeElement as HTMLElement);
      const to =
        e.key === 'ArrowDown' || e.key === 'ArrowRight'
          ? (at + 1) % all.length
          : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
            ? (at <= 0 ? all.length : at) - 1
            : e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? all.length - 1
                : null;
      if (to === null) return;
      e.preventDefault();
      all[to]?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return createPortal(
    <div className="menu-veil" onPointerDown={dismiss} onContextMenu={(e) => e.preventDefault()}>
      <div
        ref={menu}
        className="menu"
        role="menu"
        tabIndex={-1}
        data-leaving={leaving || undefined}
        onPointerDown={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => {
          if (leaving && e.target === menu.current) onClose();
        }}
      >
        <Dismiss value={dismiss}>{children}</Dismiss>
      </div>
    </div>,
    into,
  );
}

const items = (menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)'),
];

export function MenuItem({
  icon,
  children,
  hint,
  danger,
  disabled,
  checked,
  href,
  onSelect,
}: {
  icon?: GlyphName;
  children: ReactNode;
  /** Trailing note: a shortcut, why it can't be used, what it will really do. */
  hint?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Makes it a setting. The menu then stays up, since one is rarely alone. */
  checked?: boolean;
  /** Makes it a link. */
  href?: string;
  onSelect?: () => void;
}) {
  const dismiss = use(Dismiss);
  const setting = checked !== undefined;
  const inside = (
    <>
      {setting ? (
        <Glyph name="check" size={17} weight={2.6} className="menu-check" />
      ) : (
        icon && <Glyph name={icon} size={18} />
      )}
      <span>{children}</span>
      {hint && <small>{hint}</small>}
    </>
  );
  const act = () => {
    onSelect?.();
    if (!setting) dismiss();
  };
  if (href) {
    return (
      <a className="menu-item" role="menuitem" href={href} onClick={act}>
        {inside}
      </a>
    );
  }
  return (
    <button
      className="menu-item"
      role={setting ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={checked}
      data-danger={danger || undefined}
      disabled={disabled}
      onClick={act}
    >
      {inside}
    </button>
  );
}

/** Items that belong together, set apart from the rest by a line. */
export function MenuGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="menu-group" role="group" aria-label={title}>
      {title && <h3>{title}</h3>}
      {children}
    </div>
  );
}
