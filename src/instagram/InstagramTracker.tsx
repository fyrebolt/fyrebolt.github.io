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
import { useAgentSession } from './agentSession';
import {
  buildDayActivity,
  clearLocalData,
  dayKey,
  downloadHistoryJson,
  exactDate,
  filterRange,
  groupByDay,
  loadLocalData,
  loadTrackerData,
  monthYear,
  relationships,
  saveLocalData,
  searchProfiles,
  sortProfiles,
  staleness,
  timeAgo,
  trackingStartedAt,
  type DayActivity,
  type FollowEvent,
  type ListKind,
  type Profile,
  type Relationships,
  type TrackerData,
} from './data';
import DataPage from './DataPage';
import { buildFromExport, parseExport } from './importZip';
import ProfileSheet from './ProfileSheet';
import './instagram.css';

const TITLE = 'Instagram Tracker';

export default function InstagramTracker() {
  const [data, setData] = useState<TrackerData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [importState, setImportState] = useState<ImportState>({ busy: false });
  /** Whether this browser is holding on to data of its own. */
  const [local, setLocal] = useState(false);
  const [person, setPerson] = useState<string | null>(null);
  const { page, open, close } = useAppPage('/instagram/');
  const session = useAgentSession(page === 'data');

  // Mirrored into a ref so handleFiles can diff against the current data without
  // being re-created (and re-passed) on every update. Written after commit.
  const dataRef = useRef<TrackerData | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    // Prefer locally imported data (from a data-export ZIP) over the committed
    // file, unless the committed one is newer — the daily job writes that.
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

  const keep = useCallback((next: TrackerData) => {
    saveLocalData(next);
    setLocal(true);
    setData(next);
    setStatus('ready');
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      setImportState({ busy: true });
      try {
        const imported = await parseExport(files);
        keep(buildFromExport(imported, dataRef.current));
        setImportState({
          busy: false,
          note:
            `Imported ${imported.followers.length.toLocaleString()} followers and ` +
            `${imported.following.length.toLocaleString()} following.`,
        });
      } catch (e) {
        setImportState({ busy: false, error: e instanceof Error ? e.message : 'Import failed.' });
      }
    },
    [keep],
  );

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
    () => relationships(data?.followers ?? [], data?.following ?? []),
    [data?.followers, data?.following],
  );

  const list = LISTS.find((l) => l.kind === page);
  const pushed =
    page === 'data' ? (
      <DataPage
        data={data}
        state={importState}
        local={local}
        session={session}
        onBack={close}
        onFiles={handleFiles}
        onDownload={() => data && downloadHistoryJson(data)}
        onClear={handleClear}
        // A run that has just finished hands over its output directly, because
        // the deployed copy of history.json is a Pages redeploy behind.
        onPulled={keep}
      />
    ) : list && data ? (
      <PeoplePage
        key={list.kind}
        title={list.label}
        hint={list.hint}
        back={TITLE}
        onBack={close}
        total={sets[list.kind].length}
        find={(query, sort) =>
          sortProfiles(searchProfiles(sets[list.kind], query), sort).map(profileRow)
        }
        searchFor="Name or username"
        onOpen={setPerson}
      />
    ) : null;

  return (
    <div className="ig">
      <Push page={pushed} onBack={close}>
        <AppShell
          title={TITLE}
          maxWidth={1040}
          eyebrow={data && !data.sample && `Updated ${exactDate(data.generatedAt)}`}
          right={
            data && (
              <a
                className="ios-btn ios-btn-ghost nav-away"
                href={`https://instagram.com/${data.account}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`@${data.account} on Instagram`}
              >
                <span>@{data.account}</span>
                <Glyph name="external-link" size={15} weight={2.2} />
              </a>
            )
          }
        >
          {status === 'loading' && (
            <p className="tk-none">
              <Spinner label="Loading the follower history" />
            </p>
          )}
          {status === 'error' && (
            <p className="tk-none">Couldn’t load the follower history. Try again later.</p>
          )}
          {status === 'ready' && data && (
            <>
              {data.sample && (
                <Group>
                  <p className="tk-sample">
                    This is sample data. Import an Instagram export, or run the daily pull, to track{' '}
                    <b>@{data.account}</b> for real.
                  </p>
                  <Button variant="primary" onClick={() => open('data')}>
                    Set Up
                  </Button>
                </Group>
              )}
              <Tracker data={data} sets={sets} onOpenPage={open} onOpenPerson={setPerson} />
            </>
          )}
        </AppShell>
      </Push>
      {page !== 'data' && <ImportNote state={importState} floating />}
      {drop}
      {person && data && (
        <ProfileSheet
          key={person}
          username={person}
          data={data}
          onClose={() => setPerson(null)}
        />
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

const profileRow = (p: Profile): PersonRow => ({
  id: p.username,
  name: p.name || p.username,
  sub: `@${p.username}`,
  note: monthYear(p.since),
  verified: p.verified,
});

const eventRow = (e: { username: string; name?: string }, sub = `@${e.username}`): PersonRow => ({
  id: e.username,
  name: e.name || `@${e.username}`,
  sub: e.name || sub !== `@${e.username}` ? sub : undefined,
});

function Tracker({
  data,
  sets,
  onOpenPage,
  onOpenPerson,
}: {
  data: TrackerData;
  sets: Relationships;
  onOpenPage: (page: string) => void;
  onOpenPerson: (username: string) => void;
}) {
  const buckets = useMemo(() => groupByDay(data.events), [data.events]);
  const activity = useMemo(
    () => buildDayActivity(data.followers ?? [], data.events),
    [data.followers, data.events],
  );
  const [day, setDay] = useState(() => buckets[0]?.key ?? '');

  return (
    <>
      <History data={data} activity={activity} day={day} onDay={setDay} />
      {day ? (
        <Days
          data={data}
          recorded={buckets.slice(0, 30).map((b) => b.key)}
          activity={activity}
          day={day}
          onDay={setDay}
          onOpen={onOpenPerson}
        />
      ) : (
        <p className="tk-none">Nobody has come or gone yet. The first daily run sets the baseline.</p>
      )}
      <Lists sets={sets} onOpen={onOpenPage} />
      <DataRow data={data} onClick={() => onOpenPage('data')} />
    </>
  );
}

// ===== The number, and how it got there =====

type Range = '7' | '30' | '90' | '365' | '0' | 'zoom';
const RANGES: Array<{ value: Range; label: string }> = [
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: '365', label: '1Y' },
  { value: '0', label: 'All' },
];

function History({
  data,
  activity,
  day,
  onDay,
}: {
  data: TrackerData;
  activity: Map<string, DayActivity>;
  day: string;
  onDay: (key: string) => void;
}) {
  const [range, setRange] = useState<Range>('365');
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const [at, setAt] = useState<number | null>(null);

  const points = useMemo<Point[]>(() => {
    const all = data.snapshots;
    const within = zoom
      ? all.filter((s) => {
          const t = Date.parse(s.t);
          return t >= zoom[0] && t <= zoom[1];
        })
      : filterRange(all, Number(range));
    return (within.length >= 2 ? within : all.slice(-2)).map((s) => ({
      t: Date.parse(s.t),
      v: s.followers,
    }));
  }, [data.snapshots, range, zoom]);

  // The day under the chart is marked on it, unless it is simply the latest.
  const marked = useMemo(() => {
    for (let i = points.length - 2; i >= 0; i--) if (dayKey(iso(points[i].t)) === day) return i;
    return -1;
  }, [points, day]);

  if (points.length < 2) {
    return <p className="tk-none">There isn’t enough history yet to draw a graph.</p>;
  }

  const last = points[points.length - 1];
  const here = points[at ?? -1];
  const change = last.v - points[0].v;
  const that = here && activity.get(dayKey(iso(here.t)));

  return (
    <Group
      className="tk-history"
      note="Drag across the chart to zoom in, or pick a day to see who came and went."
    >
      <div className="tk-head">
        <div className="tk-figure">
          <small>Followers</small>
          <b>{(here ?? last).v.toLocaleString()}</b>
          {here ? (
            <span>
              {exactDate(iso(here.t))}
              {that && that.follows.length > 0 && <i data-up> +{that.follows.length}</i>}
              {that && that.unfollows.length > 0 && <i data-down> −{that.unfollows.length}</i>}
            </span>
          ) : (
            <span>
              <i data-up={change > 0 || undefined} data-down={change < 0 || undefined}>
                {change < 0 ? '−' : '+'}
                {Math.abs(change).toLocaleString()}
              </i>{' '}
              since {exactDate(iso(points[0].t))}
            </span>
          )}
        </div>
        <div className="tk-tools">
          {zoom && (
            <button className="ios-btn ios-btn-ghost" onClick={() => setZoom(null)}>
              Reset
            </button>
          )}
          <Segmented
            options={RANGES}
            value={zoom ? 'zoom' : range}
            onChange={(r) => {
              setRange(r);
              setZoom(null);
            }}
          />
        </div>
      </div>
      <LineChart
        points={points}
        label={`Followers since ${exactDate(iso(points[0].t))}`}
        describe={(p) => `${exactDate(iso(p.t))}: ${p.v.toLocaleString()} followers`}
        at={at}
        onAt={setAt}
        marked={marked}
        onPick={(i) => onDay(dayKey(iso(points[i].t)))}
        onZoom={(from, to) => {
          setAt(null);
          setZoom([from, to]);
        }}
      />
    </Group>
  );
}

const iso = (t: number) => new Date(t).toISOString();

// ===== Who came and went =====

function Days({
  data,
  recorded,
  activity,
  day,
  onDay,
  onOpen,
}: {
  data: TrackerData;
  /** Days with something in the log, newest first. */
  recorded: string[];
  activity: Map<string, DayActivity>;
  day: string;
  onDay: (key: string) => void;
  onOpen: (username: string) => void;
}) {
  const began = useMemo(() => {
    const t = trackingStartedAt(data.snapshots);
    return t ? dayKey(t) : null;
  }, [data.snapshots]);

  // A day picked off the chart can be one from before there was a log.
  const keys = recorded.includes(day) ? recorded : [...recorded, day].sort().reverse();
  const today = activity.get(day);
  const before = began !== null && day < began;

  const columns: DayColumn[] = [
    {
      title: 'Followed You',
      people: (today?.follows ?? []).map((p) => eventRow(p)),
      none: 'Nobody new.',
    },
  ];
  if (!before) {
    columns.push({
      title: 'Unfollowed You',
      people: (today?.unfollows ?? []).map((e) => eventRow(e)),
      none: 'Nobody left.',
    });
    if (today?.outbound.length) {
      columns.push({
        title: 'By You',
        people: today.outbound.map((e: FollowEvent) =>
          eventRow(e, e.kind === 'follow' ? 'You followed' : 'You unfollowed'),
        ),
        none: '',
      });
    }
  }

  return (
    <DayLog
      title="Daily Activity"
      days={keys.map((key) => {
        const d = activity.get(key);
        const yours = d?.outbound.length ?? 0;
        return {
          key,
          gained: d?.follows.length ?? 0,
          lost: d?.unfollows.length ?? 0,
          other: yours ? `${yours} by you` : undefined,
        };
      })}
      day={day}
      onDay={onDay}
      columns={columns}
      note={
        before
          ? `From before daily tracking began on ${exactDate(began)}, so this is whoever followed that day and still does. Anyone who left before then is lost to history.`
          : undefined
      }
      onOpen={onOpen}
    />
  );
}

// ===== Everyone =====

const LISTS: Array<{ kind: ListKind; label: string; hint: string; tone?: string }> = [
  {
    kind: 'mutuals',
    label: 'Mutuals',
    hint: 'You follow each other.',
    tone: 'var(--ig-both)',
  },
  {
    kind: 'fans',
    label: 'You Don’t Follow Back',
    hint: 'They follow you, and you haven’t followed back.',
    tone: 'var(--ig-them)',
  },
  {
    kind: 'ghosts',
    label: 'Don’t Follow You Back',
    hint: 'You follow them, and they haven’t followed back.',
    tone: 'var(--ig-you)',
  },
  { kind: 'followers', label: 'Followers', hint: 'Everyone who follows you.' },
  { kind: 'following', label: 'Following', hint: 'Everyone you follow.' },
];

function Lists({ sets, onOpen }: { sets: Relationships; onOpen: (page: string) => void }) {
  if (!sets.followers.length && !sets.following.length) return null;
  const split = LISTS.filter((l) => l.tone && sets[l.kind].length > 0);
  return (
    <section className="tk-section">
      <h2 className="tk-h2">People</h2>
      <Group flush>
        <div className="tk-split" aria-hidden>
          {split.map((l) => (
            <span key={l.kind} style={{ flex: sets[l.kind].length, background: l.tone }} />
          ))}
        </div>
        {LISTS.map((l) => (
          <LinkRow
            key={l.kind}
            tone={l.tone}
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

/**
 * Where the numbers come from. The site can't reach the job that collects them,
 * so their age is all it has to go on — and a tracker that has silently stalled
 * is worse than one that says so.
 */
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
