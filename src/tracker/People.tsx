import { useEffect, useRef, useState, type ReactNode } from 'react';
import AppShell from '../ios/AppShell';
import { Back, Group, SearchField, Segmented } from '../ios';
import Glyph from '../ios/Glyph';
import { initials } from './names';

/** Somebody, as a row in a list. */
export interface PersonRow {
  /** Whatever the app needs to look them up again. */
  id: string;
  name: string;
  sub?: string;
  /** At the far end: a date, a count. */
  note?: string;
  verified?: boolean;
  /** Nobody in particular. There is nothing to open. */
  anonymous?: boolean;
}

/**
 * Initials on grey, as Contacts does for anyone without a picture. There are no
 * stored pictures on purpose: both sites sign their image addresses and expire
 * them within days.
 */
export function Monogram({ name, src, size = 40 }: { name?: string; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const letters = name ? initials(name) : '';
  return (
    <span className="tk-face" style={{ width: size, height: size, fontSize: size * 0.39 }} aria-hidden>
      {src && !broken ? (
        <img src={src} alt="" onError={() => setBroken(true)} />
      ) : (
        letters || <Glyph name="user" size={size * 0.56} filled weight={1} />
      )}
    </span>
  );
}

export function Person({ person, onOpen }: { person: PersonRow; onOpen: (id: string) => void }) {
  const { id, name, sub, note, verified, anonymous } = person;
  const inside = (
    <>
      <Monogram name={anonymous ? undefined : name} />
      <span className="tk-who">
        <b>
          <span>{name}</span>
          {verified && <Verified />}
        </b>
        {sub && <small>{sub}</small>}
      </span>
      {note && <span className="tk-note">{note}</span>}
    </>
  );
  if (anonymous) return <div className="ios-row tk-person">{inside}</div>;
  return (
    <button className="ios-row tk-person" onClick={() => onOpen(id)}>
      {inside}
    </button>
  );
}

export function Verified() {
  return (
    <svg className="tk-verified" viewBox="0 0 24 24" role="img" aria-label="Verified">
      <path
        fill="currentColor"
        d="M12 1.6l2.7 2 3.3-.2 1.1 3.1 2.6 2-.9 3.2.9 3.2-2.6 2-1.1 3.1-3.3-.2-2.7 2-2.7-2-3.3.2-1.1-3.1-2.6-2 .9-3.2-.9-3.2 2.6-2L6 3.4l3.3.2z"
      />
      <path d="M8 11.9l2.7 2.7 5.2-5.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ROW = 62;

/**
 * A long list of people in the page's own scroll. Only the ones near the screen
 * exist, so a few thousand scroll as smoothly as a dozen; that relies on every
 * row being the same height, which the stylesheet sees to.
 */
export function PeopleRows({ people, onOpen }: { people: PersonRow[]; onOpen: (id: string) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState({ from: 0, to: 24 });
  const count = people.length;

  useEffect(() => {
    const el = list.current;
    const scroller = el?.closest('.shell-scroll');
    if (!el || !scroller) return;
    const read = () => {
      const top = scroller.scrollTop - offsetIn(el, scroller);
      // In blocks of eight, so most scroll events change nothing.
      const from = Math.max(0, (Math.floor(top / ROW / 8) - 1) * 8);
      const to = Math.min(count, (Math.ceil((top + scroller.clientHeight) / ROW / 8) + 1) * 8);
      setSpan((was) => (was.from === from && was.to === to ? was : { from, to }));
    };
    read();
    scroller.addEventListener('scroll', read, { passive: true });
    const watch = new ResizeObserver(read);
    watch.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', read);
      watch.disconnect();
    };
  }, [count]);

  const from = Math.min(span.from, Math.max(0, count - 1));
  return (
    <div ref={list} className="tk-long" style={{ height: count * ROW }}>
      <div style={{ translate: `0 ${from * ROW}px` }}>
        {people.slice(from, span.to).map((p) => (
          <Person key={p.id} person={p} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

/** How far down a scroller's contents something is, transforms not counted. */
function offsetIn(el: HTMLElement, scroller: Element): number {
  let y = 0;
  for (let at: HTMLElement | null = el; at && at !== scroller; at = at.offsetParent as HTMLElement | null) {
    y += at.offsetTop;
  }
  return y;
}

export type SortKey = 'recent' | 'oldest' | 'az';
const SORTS: Array<{ value: SortKey; label: string }> = [
  { value: 'recent', label: 'Recent' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'az', label: 'A–Z' },
];

/** One list of people, on a page of its own, to search and sort. */
export function PeoplePage({
  title,
  hint,
  back,
  onBack,
  total,
  find,
  onOpen,
  searchFor,
}: {
  title: string;
  hint: string;
  back: string;
  onBack: () => void;
  total: number;
  /** The list, cut down to a search and put in order. */
  find: (query: string, sort: SortKey) => PersonRow[];
  onOpen: (id: string) => void;
  searchFor: string;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const people = find(query, sort);
  return (
    <AppShell title={title} maxWidth={760} left={<Back to={back} onClick={onBack} />}>
      <p className="tk-hint">{hint}</p>
      <div className="tk-find">
        <SearchField value={query} onChange={setQuery} placeholder={searchFor} />
        <Segmented options={SORTS} value={sort} onChange={setSort} />
      </div>
      {people.length ? (
        <Group
          flush
          title={
            query
              ? `${people.length.toLocaleString()} of ${total.toLocaleString()}`
              : `${total.toLocaleString()} ${total === 1 ? 'Person' : 'People'}`
          }
        >
          <PeopleRows people={people} onOpen={onOpen} />
        </Group>
      ) : (
        <p className="tk-none">{query ? `Nobody matches “${query}”.` : 'Nobody here.'}</p>
      )}
    </AppShell>
  );
}

/** A row that leads to a page: what, how many, and a chevron. */
export function LinkRow({
  children,
  value,
  tone,
  onClick,
}: {
  children: ReactNode;
  value?: ReactNode;
  /** A colour to key it to the bar above. */
  tone?: string;
  onClick: () => void;
}) {
  return (
    <button className="ios-row tk-link" onClick={onClick}>
      {tone && <i className="tk-key" style={{ background: tone }} aria-hidden />}
      <span>{children}</span>
      {value !== undefined && <span className="tk-value">{value}</span>}
      <Glyph name="chevron-right" size={18} weight={2.4} className="tk-chevron" />
    </button>
  );
}
