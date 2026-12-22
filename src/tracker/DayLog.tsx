import { useEffect, useRef } from 'react';
import { Group } from '../ios';
import { Person, type PersonRow } from './People';

export interface LoggedDay {
  /** YYYY-MM-DD, local. */
  key: string;
  gained: number;
  lost: number;
  /** Things that happened that were neither, if that is all there was. */
  other?: string;
}

export interface DayColumn {
  title: string;
  people: PersonRow[];
  /** What to say when there is nobody. */
  none: string;
}

/** What happened, a day at a time: a strip of days, and under it who. */
export default function DayLog({
  title,
  days,
  day,
  onDay,
  columns,
  note,
  onOpen,
}: {
  title: string;
  days: LoggedDay[];
  day: string;
  onDay: (key: string) => void;
  columns: DayColumn[];
  note?: string;
  onOpen: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  // Chosen from somewhere else — the chart — the day may be off the end.
  useEffect(() => {
    const el = strip.current;
    const chip = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !chip) return;
    const off = chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2;
    if (chip.offsetLeft < el.scrollLeft || chip.offsetLeft + chip.offsetWidth > el.scrollLeft + el.clientWidth) {
      el.scrollTo({ left: off, behavior: 'smooth' });
    }
  }, [day]);

  return (
    <section className="tk-section">
      <h2 className="tk-h2">{title}</h2>
      <div ref={strip} className="tk-days" role="tablist" aria-label="Days">
        {days.map((d) => (
          <button
            key={d.key}
            role="tab"
            aria-selected={d.key === day}
            onClick={() => onDay(d.key)}
          >
            <b>{dayName(d.key, day)}</b>
            <span>
              {d.gained > 0 && <i data-up>+{d.gained}</i>}
              {d.lost > 0 && <i data-down>−{d.lost}</i>}
              {!d.gained && !d.lost && (d.other ?? '—')}
            </span>
          </button>
        ))}
      </div>
      <div className="tk-cols" data-of={columns.length}>
        {columns.map((c) => (
          <Group
            key={c.title}
            flush
            title={c.title}
            action={c.people.length > 0 && <span className="tk-count">{c.people.length}</span>}
          >
            {c.people.length ? (
              c.people.map((p) => <Person key={p.id} person={p} onOpen={onOpen} />)
            ) : (
              <p className="tk-nobody">{c.none}</p>
            )}
          </Group>
        ))}
      </div>
      {note && <p className="ios-group-note">{note}</p>}
    </section>
  );
}

/** "Aug 30", with the year only when it isn't the one everything else is in. */
function dayName(key: string, near: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: key.slice(0, 4) === near.slice(0, 4) ? undefined : 'numeric',
  });
}
