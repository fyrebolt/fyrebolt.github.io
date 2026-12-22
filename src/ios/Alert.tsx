import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../os/hooks';
import './menu.css';

/**
 * A question that has to be answered before anything else. Return says yes,
 * Escape says no, and nothing happens until one of them is chosen: unlike a
 * menu or a sheet, touching beside it doesn't count as an answer.
 */
export default function Alert({
  title,
  message,
  action,
  danger = false,
  onConfirm,
  onClose,
}: {
  title: string;
  message?: string;
  /** What the button that goes ahead says: the verb, not "OK". */
  action: string;
  danger?: boolean;
  onConfirm: () => void;
  /** Called once it has gone, whichever way it was answered. */
  onClose: () => void;
}) {
  const { overlay, active } = useApp();
  const [leaving, setLeaving] = useState(false);

  const answer = useCallback(
    (yes: boolean) => {
      if (yes) onConfirm();
      setLeaving(true);
    },
    [onConfirm],
  );

  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(onClose, 160);
    return () => clearTimeout(id);
  }, [leaving, onClose]);

  useEffect(() => {
    if (!active || leaving) return;
    const onKey = (e: KeyboardEvent) => {
      // Left alone, these work the buttons; everything else stops here.
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        answer(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active, leaving, answer]);

  if (!overlay) return null;
  return createPortal(
    <div className="alert-veil" data-leaving={leaving || undefined}>
      <div className="alert" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {message && <p>{message}</p>}
        <div className="alert-buttons">
          <button className="ios-btn" onClick={() => answer(false)}>
            Cancel
          </button>
          <button
            className="ios-btn ios-btn-primary"
            data-danger={danger || undefined}
            onClick={() => answer(true)}
            autoFocus
          >
            {action}
          </button>
        </div>
      </div>
    </div>,
    overlay,
  );
}
