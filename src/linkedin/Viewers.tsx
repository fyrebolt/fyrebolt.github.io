import { useMemo, useState, type CSSProperties } from 'react';
import AppShell from '../ios/AppShell';
import { Back, Group, SearchField, Segmented } from '../ios';
import { LinkRow, PeopleRows, Person, type PersonRow } from '../tracker/People';
import {
  collapseViewers,
  dayKey,
  exactDate,
  filterViewers,
  searchViewers,
  topBy,
  viewStats,
  viewsPerDay,
  type TrackerData,
  type Viewer,
  type ViewerFilter,
} from './data';

const DAYS = 30;
/** How many of the latest to show before sending people to the full list. */
const LATEST = 5;

const DEGREE = ['', '1st', '2nd', '3rd'];

function viewerRow(v: Viewer): PersonRow {
  const name = v.name ?? v.label ?? 'Someone on LinkedIn';
  // A withheld viewer's label already reads "Someone at Acme", so repeating the
  // company underneath it just says Acme twice.
  const company = v.company && !name.includes(v.company) ? v.company : undefined;
  return {
    id: v.id ?? v.key,
    name,
    sub: [DEGREE[v.degree ?? 0], v.headline, company].filter(Boolean).join(' · '),
    note: v.visits > 1 ? `${v.visits} visits` : shortDate(dayKey(v.lastAt)),
    anonymous: v.anonymous,
  };
}

/** Who has been looking: a month of days, and whoever was last. */
export function Viewers({
  data,
  onAll,
  onOpen,
}: {
  data: TrackerData;
  onAll: () => void;
  onOpen: (id: string) => void;
}) {
  // Memoised because `?? []` would otherwise mint a new array on every render.
  const views = useMemo(() => data.views ?? [], [data.views]);
  const [day, setDay] = useState<string | null>(null);

  const stats = useMemo(() => viewStats(views), [views]);
  const bars = useMemo(
    () => viewsPerDay(views, DAYS, data.generatedAt),
    [views, data.generatedAt],
  );
  const viewers = useMemo(
    () => collapseViewers(day ? views.filter((v) => dayKey(v.t) === day) : views),
    [views, day],
  );

  if (!views.length) {
    return (
      <section className="tk-section">
        <h2 className="tk-h2">Who Viewed Your Profile</h2>
        <Group>
          <p className="tk-sample">
            Nobody recorded yet. LinkedIn shows only your most recent viewers and drops them after
            90 days; the daily pull keeps each day’s list for good, so this fills in from the first
            run onwards.
          </p>
        </Group>
      </section>
    );
  }

  const peak = Math.max(1, ...bars.map((b) => b.count));
  const shown = day ? viewers : viewers.slice(0, LATEST);
  return (
    <section className="tk-section">
      <h2 className="tk-h2">Who Viewed Your Profile</h2>
      <Group flush className="li-viewers">
        <div className="li-bars">
          <div role="group" aria-label={`Profile views per day, ${DAYS} days`}>
            {bars.map((b) => (
              <button
                key={b.key}
                aria-pressed={b.key === day}
                aria-label={`${shortDate(b.key)}, ${b.count} view${b.count === 1 ? '' : 's'}`}
                title={`${shortDate(b.key)}: ${b.count} view${b.count === 1 ? '' : 's'}`}
                disabled={!b.count}
                style={{ '--h': b.count / peak } as CSSProperties}
                onClick={() => setDay(day === b.key ? null : b.key)}
              />
            ))}
          </div>
          <p>
            <span>{shortDate(bars[0].key)}</span>
            {stats.busiestDay && (
              <span>
                Busiest: {shortDate(stats.busiestDay.key)}, {stats.busiestDay.count} views
              </span>
            )}
            <span>{shortDate(bars[bars.length - 1].key)}</span>
          </p>
        </div>
        {shown.map((v) => (
          <Person key={v.key} person={viewerRow(v)} onOpen={onOpen} />
        ))}
        {day ? (
          <LinkRow onClick={() => setDay(null)} value={shortDate(day)}>
            Show Every Day
          </LinkRow>
        ) : (
          <LinkRow onClick={onAll} value={viewers.length.toLocaleString()}>
            All Viewers
          </LinkRow>
        )}
      </Group>
      <p className="ios-group-note">
        {stats.total.toLocaleString()} views in all. {stats.people.toLocaleString()} people LinkedIn
        named, {stats.repeat.toLocaleString()} of whom came back.
      </p>
    </section>
  );
}

const FILTERS: Array<{ value: ViewerFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'named', label: 'Named' },
  { value: 'anonymous', label: 'Anonymous' },
  { value: 'repeat', label: 'Repeat' },
];

export function ViewersPage({
  data,
  back,
  onBack,
  onOpen,
}: {
  data: TrackerData;
  back: string;
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const views = useMemo(() => data.views ?? [], [data.views]);
  const [filter, setFilter] = useState<ViewerFilter>('all');
  const [query, setQuery] = useState('');
  const stats = useMemo(() => viewStats(views), [views]);
  const companies = useMemo(() => topBy(views, 'company'), [views]);
  const all = useMemo(() => collapseViewers(views), [views]);
  const people = searchViewers(filterViewers(all, filter), query).map(viewerRow);

  return (
    <AppShell title="All Viewers" maxWidth={760} left={<Back to={back} onClick={onBack} />}>
      <div className="tk-find">
        <SearchField value={query} onChange={setQuery} placeholder="Name, title or company" />
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      </div>
      {companies.length > 0 && (
        <div className="li-from" role="group" aria-label="Most views from">
          {companies.map((c) => (
            <button
              key={c.label}
              aria-pressed={query === c.label}
              onClick={() => setQuery(query === c.label ? '' : c.label)}
            >
              {c.label} <small>{c.count}</small>
            </button>
          ))}
        </div>
      )}
      {people.length ? (
        <Group
          flush
          title={`${people.length.toLocaleString()} Viewers`}
          note={
            `${data.redacted ? 'Names are withheld from the published file by design: nobody who looked at a profile agreed to be listed on a public page. To see the full log on this device, drop in scripts/.linkedin-private.json. ' : ''}` +
            'Anonymous viewers are LinkedIn’s own doing: people browsing in private mode, or whose setting hides them. ' +
            `Two described the same way can’t be told apart, so ${stats.anonymous.toLocaleString()} anonymous is a count of views, not people.`
          }
        >
          <PeopleRows people={people} onOpen={onOpen} />
        </Group>
      ) : (
        <p className="tk-none">Nobody matches.</p>
      )}
    </AppShell>
  );
}

function shortDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return exactDate(key);
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
