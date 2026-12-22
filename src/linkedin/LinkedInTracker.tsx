import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../ios/AppShell';
import { Button, Group, Segmented } from '../ios';
import Glyph from '../ios/Glyph';
import Push from '../ios/Push';
import Spinner from '../ios/Spinner';
import { useFileDrop } from '../ios/useFileDrop';
import { useAppPage } from '../os/hooks';
import { Age, ImportNote, type ImportState } from '../tracker/Data';
import DayLog, { type DayColumn } from '../tracker/DayLog';
import LineChart, { type Point } from '../tracker/LineChart';
import { LinkRow, PeoplePage, type PersonRow } from '../tracker/People';
import '../tracker/tracker.css';
import {
  clearLocalData,
  downloadHistoryJson,
  exactDate,
  filterRange,
  groupByDay,
  loadLocalData,
  loadTrackerData,
  monthYear,
  relationships,
  saveLocalData,
  searchPeople,
  seriesValue,
  sortPeople,
  staleness,
  timeAgo,
  type ListKind,
  type NetworkEvent,
  type Person,
  type Relationships,
  type SeriesKey,
  type TrackerData,
} from './data';
import DataPage from './DataPage';
import { buildFromExport, parseExport } from './importExport';
import ProfileSheet from './ProfileSheet';
import { Viewers, ViewersPage } from './Viewers';
import './linkedin.css';

const TITLE = 'LinkedIn Tracker';

export default function LinkedInTracker() {
  const [data, setData] = useState<TrackerData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [importState, setImportState] = useState<ImportState>({ busy: false });
  /** Whether this browser is holding on to data of its own. */
  const [local, setLocal] = useState(false);
  const [person, setPerson] = useState<string | null>(null);
  const { page, open, close } = useAppPage('/linkedin/');

  // Mirrored into a ref so the import handler can merge onto the current data
  // without being re-created (and re-passed) on every update.
  const dataRef = useRef<TrackerData | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    // Prefer locally imported data over the committed file unless the committed
    // one is newer — the daily job writes that. Local data is also how the
    // unredacted viewer log gets seen, so it must not be silently overwritten.
    const mine = loadLocalData();
    loadTrackerData().then((remote) => {
      if (cancelled) return;
      const best = pickFresher(mine, remote);
      setLocal(mine !== null);
      setData(best);
      setStatus(best ? 'ready' : 'error');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFiles = useCallback(async (files: File[]) => {
    setImportState({ busy: true });
    try {
      const { lists, profile, name, history } = await parseExport(files);
      const previous = dataRef.current;

      // A dropped history.json is used as-is; a CSV export is reconstructed and
      // merged onto what we already had.
      const next = history
        ? history
        : buildFromExport(lists, profile ?? previous?.profile ?? '', name, previous);

      saveLocalData(next);
      setLocal(true);
      setData(next);
      setStatus('ready');
      setImportState({
        busy: false,
        note: history
          ? `Loaded ${history.views?.length.toLocaleString() ?? 0} recorded profile views from that file.`
          : `Imported ${lists.connections.length.toLocaleString()} connections and ` +
            `${lists.followers.length.toLocaleString()} followers, with their real dates.`,
      });
    } catch (e) {
      setImportState({ busy: false, error: e instanceof Error ? e.message : 'Import failed.' });
    }
  }, []);

  const handleClear = useCallback(() => {
    clearLocalData();
    setLocal(false);
    setImportState({ busy: false });
    setStatus('loading');
    loadTrackerData().then((d) => {
      setData(d);
      setStatus(d ? 'ready' : 'error');
    });
  }, []);

  const drop = useFileDrop(handleFiles, 'Drop to Import');

  const sets = useMemo(
    () => relationships(data?.connections ?? [], data?.followers ?? []),
    [data?.connections, data?.followers],
  );

  const list = LISTS.find((l) => l.kind === page);
  const pushed =
    page === 'data' ? (
      <DataPage
        data={data}
        state={importState}
        local={local}
        onBack={close}
        onFiles={handleFiles}
        onDownload={() => data && downloadHistoryJson(data)}
        onClear={handleClear}
      />
    ) : page === 'viewers' && data ? (
      <ViewersPage data={data} back={TITLE} onBack={close} onOpen={setPerson} />
    ) : list && data ? (
      <PeoplePage
        key={list.kind}
        title={list.label}
        hint={list.hint}
        back={TITLE}
        onBack={close}
        total={sets[list.kind].length}
        find={(query, sort) => sortPeople(searchPeople(sets[list.kind], query), sort).map(personRow)}
        searchFor="Name, title or company"
        onOpen={setPerson}
      />
    ) : null;

  return (
    <div className="li">
      <Push page={pushed} onBack={close}>
        <AppShell
          title={TITLE}
          maxWidth={1040}
          eyebrow={data && (data.sample ? 'Unfinished' : `Updated ${exactDate(data.generatedAt)}`)}
          right={
            data && (
              <a
                className="ios-btn ios-btn-ghost nav-away"
                href={`https://www.linkedin.com/in/${data.profile}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${data.name ?? data.profile} on LinkedIn`}
              >
                <span>{data.name ?? `/in/${data.profile}`}</span>
                <Glyph name="external-link" size={15} weight={2.2} />
              </a>
            )
          }
        >
          {status === 'loading' && (
            <p className="tk-none">
              <Spinner label="Loading the network history" />
            </p>
          )}
          {status === 'error' && (
            <p className="tk-none">Couldn’t load the network history. Try again later.</p>
          )}
          {status === 'ready' && data && (
            <>
              <Unfinished sample={Boolean(data.sample)} onImport={() => open('data')} />
              <Growth data={data} />
              <Viewers
                data={data}
                onAll={() => open('viewers')}
                onOpen={setPerson}
              />
              <Network events={data.events} onOpen={setPerson} />
              <Lists sets={sets} onOpen={open} />
              <DataRow data={data} onClick={() => open('data')} />
            </>
          )}
        </AppShell>
      </Push>
      {page !== 'data' && <ImportNote state={importState} floating />}
      {drop}
      {person && data && (
        <ProfileSheet key={person} id={person} data={data} onClose={() => setPerson(null)} />
      )}
    </div>
  );
}

/** Whichever source has the more recent successful check wins. */
function pickFresher(a: TrackerData | null, b: TrackerData | null): TrackerData | null {
  if (!a) return b;
  if (!b) return a;
  const ta = new Date(a.generatedAt).getTime() || 0;
  const tb = new Date(b.generatedAt).getTime() || 0;
  return tb > ta ? b : a;
}

/**
 * States plainly that this isn't finished.
 *
 * The page is deployed and reachable even though it's off the Home Screen, so
 * someone can land here cold. Everything below renders real, working UI over
 * sample data, which is exactly the kind of thing that reads as a live tracker
 * unless it says otherwise.
 */
function Unfinished({ sample, onImport }: { sample: boolean; onImport: () => void }) {
  return (
    <Group>
      <p className="tk-sample">
        <b>A work in progress{sample && ', showing sample data'}.</b> The app works, but the daily
        pull behind it doesn’t yet: LinkedIn cuts off a scripted session after a handful of
        requests, so profile views can’t be collected reliably. Connections can come from LinkedIn’s
        own data export, which needs no API at all.
      </p>
      <div className="li-buttons">
        <Button variant="primary" onClick={onImport}>
          Import an Export
        </Button>
        <a
          className="ios-btn"
          href="https://github.com/fyrebolt/fyrebolt.github.io#-linkedin-tracker-linkedin-unfinished"
          target="_blank"
          rel="noopener noreferrer"
        >
          Read More
        </a>
      </div>
    </Group>
  );
}

// ===== The numbers, and how they got there =====

type Range = '7' | '30' | '90' | '365' | '0';
const RANGES: Array<{ value: Range; label: string }> = [
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: '365', label: '1Y' },
  { value: '0', label: 'All' },
];
const SERIES: Array<{ key: SeriesKey; label: string; unit: string }> = [
  { key: 'connections', label: 'Connections', unit: 'connections' },
  { key: 'followers', label: 'Followers', unit: 'followers' },
  { key: 'views', label: 'Views in 90 Days', unit: 'views in the 90 days before' },
];

const iso = (t: number) => new Date(t).toISOString();

function Growth({ data }: { data: TrackerData }) {
  const [range, setRange] = useState<Range>('365');
  const [series, setSeries] = useState<SeriesKey>('connections');
  const [at, setAt] = useState<number | null>(null);

  const lines = useMemo(() => {
    const within = filterRange(data.snapshots, Number(range));
    const line = (key: SeriesKey): Point[] =>
      within.flatMap((s) => {
        const v = seriesValue(s, key);
        return v === null ? [] : [{ t: Date.parse(s.t), v }];
      });
    return { connections: line('connections'), followers: line('followers'), views: line('views') };
  }, [data.snapshots, range]);

  const points = lines[series];
  const here = points[at ?? -1];
  const { unit } = SERIES.find((s) => s.key === series)!;

  return (
    <Group className="tk-history">
      <div className="tk-head">
        <div className="li-series" role="tablist" aria-label="What to show">
          {SERIES.map(({ key, label }) => {
            const line = lines[key];
            const last = line[line.length - 1];
            const change = last ? last.v - line[0].v : 0;
            const on = key === series;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={on}
                className="tk-figure"
                onClick={() => {
                  setSeries(key);
                  setAt(null);
                }}
              >
                <small>{label}</small>
                <b>{((on && here) || last)?.v.toLocaleString() ?? '—'}</b>
                <span>
                  {on && here ? (
                    exactDate(iso(here.t))
                  ) : change ? (
                    <i data-up={change > 0 || undefined} data-down={change < 0 || undefined}>
                      {change < 0 ? '−' : '+'}
                      {Math.abs(change).toLocaleString()}
                    </i>
                  ) : (
                    'No change'
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <div className="tk-tools">
          <Segmented
            options={RANGES}
            value={range}
            onChange={(r) => {
              setRange(r);
              setAt(null);
            }}
          />
        </div>
      </div>
      {points.length < 2 ? (
        <p className="tk-none">There isn’t enough history yet to draw this one.</p>
      ) : (
        <LineChart
          points={points}
          label={`${SERIES.find((s) => s.key === series)!.label} since ${exactDate(iso(points[0].t))}`}
          describe={(p) => `${exactDate(iso(p.t))}: ${p.v.toLocaleString()} ${unit}`}
          at={at}
          onAt={setAt}
        />
      )}
    </Group>
  );
}

// ===== Who came and went =====

const eventRow = (e: NetworkEvent): PersonRow => ({
  id: e.id,
  name: e.name ?? e.id,
  sub:
    e.kind === 'connect' || e.kind === 'disconnect'
      ? e.headline
      : [e.dir === 'out' ? `You ${e.kind}ed` : e.kind === 'unfollow' && 'Unfollowed you', e.headline]
          .filter(Boolean)
          .join(' · '),
});

function Network({ events, onOpen }: { events: NetworkEvent[]; onOpen: (id: string) => void }) {
  const days = useMemo(() => groupByDay(events).slice(0, 30), [events]);
  const [day, setDay] = useState(() => days[0]?.key ?? '');
  const today = days.find((d) => d.key === day) ?? days[0];
  if (!today) return null;

  const columns: DayColumn[] = [
    { title: 'New Connections', people: today.connects.map(eventRow), none: 'Nobody new.' },
    { title: 'Connections Lost', people: today.disconnects.map(eventRow), none: 'Nobody left.' },
  ];
  if (today.follows.length) {
    columns.push({ title: 'Followers', people: today.follows.map(eventRow), none: '' });
  }
  return (
    <DayLog
      title="Network Activity"
      days={days.map((d) => ({
        key: d.key,
        gained: d.connects.length,
        lost: d.disconnects.length,
        other: d.follows.length
          ? `${d.follows.length} follower${d.follows.length === 1 ? '' : 's'}`
          : undefined,
      }))}
      day={today.key}
      onDay={setDay}
      columns={columns}
      onOpen={onOpen}
    />
  );
}

// ===== Everyone =====

const LISTS: Array<{ kind: ListKind; label: string; hint: string }> = [
  {
    kind: 'connections',
    label: 'Connections',
    hint: 'Your 1st-degree connections, mutual by definition.',
  },
  { kind: 'followers', label: 'Followers', hint: 'Everyone who follows your posts.' },
  {
    kind: 'both',
    label: 'Connected and Following',
    hint: 'Connected to you, and following your posts.',
  },
  {
    kind: 'onlyFollowers',
    label: 'Following, Not Connected',
    hint: 'They follow you without ever having connected.',
  },
];

const personRow = (p: Person): PersonRow => ({
  id: p.id,
  name: p.name ?? p.id,
  sub: [p.headline, p.company].filter(Boolean).join(' · '),
  note: monthYear(p.since),
});

function Lists({ sets, onOpen }: { sets: Relationships; onOpen: (page: string) => void }) {
  if (!sets.connections.length && !sets.followers.length) return null;
  return (
    <section className="tk-section">
      <h2 className="tk-h2">People</h2>
      <Group flush>
        {LISTS.map((l) => (
          <LinkRow
            key={l.kind}
            value={sets[l.kind].length.toLocaleString()}
            onClick={() => onOpen(l.kind)}
          >
            {l.label}
          </LinkRow>
        ))}
      </Group>
    </section>
  );
}

function DataRow({ data, onClick }: { data: TrackerData; onClick: () => void }) {
  const late = !data.sample && staleness(data.generatedAt).level !== 'ok';
  return (
    <section className="tk-section">
      <Group flush>
        <LinkRow
          onClick={onClick}
          value={
            <Age of={data.generatedAt} late={late}>
              {data.sample ? 'Sample' : timeAgo(data.generatedAt)}
            </Age>
          }
        >
          Data and Updates
        </LinkRow>
      </Group>
    </section>
  );
}
