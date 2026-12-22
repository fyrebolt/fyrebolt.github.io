import type { CSSProperties } from 'react';
import { useNow } from '../../os/hooks';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** This month, with today picked out. */
export default function CalendarWidget() {
  const now = useNow();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const rows = 1 + Math.ceil((offset + days) / 7);

  return (
    <div className="w-calendar" aria-label={now.toLocaleDateString([], { dateStyle: 'full' })}>
      <h2>{now.toLocaleDateString([], { month: 'long' })}</h2>
      <div className="w-calendar-grid" style={{ '--rows': rows } as CSSProperties} aria-hidden>
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="head" data-weekend={i % 6 === 0 || undefined}>
            {d}
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => (
          <span
            key={i}
            style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
            data-weekend={(offset + i) % 7 === 0 || (offset + i) % 7 === 6 || undefined}
            data-today={i + 1 === today || undefined}
          >
            {i + 1}
          </span>
        ))}
      </div>
    </div>
  );
}
