import { useEffect, useState } from 'react';
import AppShell from '../ios/AppShell';
import { Back, Group } from '../ios';
import { ExportGroup, Fact, Late, type ImportState } from '../tracker/Data';
import AgentControls from './AgentControls';
import { fetchLastAttempt, type LastAttempt } from './agent';
import type { AgentSession } from './agentSession';
import { staleness, timeAgo, type TrackerData } from './data';
import {
  describeWindow,
  formatClock,
  formatDayLabel,
  formatRelative,
  nextAttempt,
  resolveSchedule,
  zoneAbbrev,
} from './schedule';

/**
 * Where the numbers come from, when they last did, and everything that can be
 * done about it. All the machinery is on this one page, so that the tracker
 * itself is only about followers.
 */
export default function DataPage({
  data,
  state,
  local,
  session,
  onBack,
  onFiles,
  onDownload,
  onClear,
  onPulled,
}: {
  data: TrackerData | null;
  state: ImportState;
  /** This browser has imported data of its own. */
  local: boolean;
  session: AgentSession;
  onBack: () => void;
  onFiles: (files: File[]) => void;
  onDownload: () => void;
  onClear: () => void;
  onPulled: (fresh: TrackerData) => void;
}) {
  const live = data !== null && !data.sample;
  const { hours, level } = live ? staleness(data.generatedAt) : { hours: 0, level: 'ok' };

  return (
    <AppShell
      title="Data and Updates"
      maxWidth={760}
      left={<Back to="Instagram Tracker" onClick={onBack} />}
    >
      {level !== 'ok' && (
        <Late hours={hours}>
          The usual cause is an expired Instagram session cookie. To check:{' '}
          <code>./scripts/instagram-schedule.sh status</code>
        </Late>
      )}
      {session.available && (
        <Group title="On This Mac">
          <div className="ig-agent">
            <AgentControls session={session} onPulled={onPulled} />
          </div>
        </Group>
      )}
      {live && <Collection data={data} session={session} />}

      <ExportGroup
        title="Instagram’s Own Export"
        accept=".zip,.json,application/zip,application/json"
        note={
          <>
            Fills in the real dates people followed, which the daily job can’t see. In Accounts
            Center, choose Download your information, then Followers and following as JSON. Drop the{' '}
            <code>.zip</code> anywhere on this app, or just <code>followers_1.json</code> and{' '}
            <code>following.json</code>. It is read here in your browser and never uploaded.
          </>
        }
        state={state}
        onFiles={onFiles}
        onDownload={live ? onDownload : undefined}
        onClear={local ? onClear : undefined}
      />
    </AppShell>
  );
}

/**
 * When this reading was taken, how, and when the next one is due.
 *
 * The schedule is whatever the pull last read out of its own LaunchAgent, so
 * everything here is reported rather than assumed — a file written by a manual
 * run carries no schedule, and this says so instead of inventing a time.
 */
function Collection({ data, session }: { data: TrackerData; session: AgentSession }) {
  // The countdown is the point of this, so it can't be frozen at the moment the
  // page opened. A minute is finer than anything displayed here changes.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Owned here rather than by the row that shows it: a cooling-off period
  // contradicts "Today" and "Next pull" below, and those rows have to be able
  // to see it.
  const attempt = useLastAttempt(session);
  const held = holdUntil(attempt, now);

  // A file with no schedule of its own still gets a time, from the default the
  // installer uses — flagged as assumed rather than presented as fact.
  const { schedule, assumed } = resolveSchedule(data.schedule);
  const next = nextAttempt(schedule, data.generatedAt, now)!;
  const zone = zoneAbbrev(next.at, schedule.timeZone);
  const dayLabel = formatDayLabel(next.at, now, schedule.timeZone);
  const clock = formatClock(next.at, schedule.timeZone);

  return (
    <Group
      title="Updates"
      flush
      note={
        data.schedule
          ? 'Read from instagram.com once a day by a scheduled job on the Mac at home, with a saved session, then committed to this site.'
          : 'Read from instagram.com by hand, with a saved session, then committed to this site.'
      }
    >
      <dl>
        <Fact name="Collected" value={when(data.generatedAt)} note={timeAgo(data.generatedAt)} />
        <LastAttemptRow attempt={attempt} now={now} />
        <Fact
          name="Holding"
          value={`${(data.followers?.length ?? 0).toLocaleString()} followers, ${(data.following?.length ?? 0).toLocaleString()} following`}
        />
        <Fact
          name="Today"
          value={
            next.satisfied
              ? 'Done'
              : held
                ? 'Not in yet; holding off after a refusal'
                : 'Not in yet; still retrying'
          }
        />
        <Fact
          name="Next Pull"
          value={
            (dayLabel === 'today' ? clock : `${dayLabel[0].toUpperCase()}${dayLabel.slice(1)} at ${clock}`) +
            (zone ? ` ${zone}` : '')
          }
          note={
            `${formatRelative(next.at, now)}. ` +
            (held
              ? `Firings before ${formatClock(held, schedule.timeZone)} will do nothing: the job is backing off after a refusal, not following the schedule.`
              : next.satisfied
                ? 'Today is done, so the hourly firings until then will do nothing.'
                : 'This is the next retry. It stops as soon as one succeeds.')
          }
        />
        <Fact
          name="Schedule"
          value={describeWindow(schedule, now)}
          note={
            assumed
              ? 'Assumed. This file predates schedule recording, or came from a manual run; the next scheduled pull writes the real one here.'
              : 'Read from the installed job. Retries, not repeats: at most one pull a day.'
          }
        />
      </dl>
    </Group>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** How long the "Last attempt" line waits before asking the agent again. */
const ATTEMPT_POLL_MS = 20_000;

/**
 * When the tracker last *tried*, who asked it to, and what went wrong.
 *
 * "Collected" above says when a pull last worked, which is a different question
 * and a misleading one on its own: an expired cookie writes no history.json, so
 * a tracker that has been failing all week looks identical to one that simply
 * hasn't been due yet. This is the row that tells them apart.
 *
 * It can only come from the local agent — a failure produces no commit, so the
 * published site has no way to hear about it. Renders nothing anywhere else,
 * which is the same deal the Update now button makes.
 */
function useLastAttempt(session: AgentSession): LastAttempt | null {
  const { available, token } = session;
  const [attempt, setAttempt] = useState<LastAttempt | null>(null);

  useEffect(() => {
    if (available !== true || !token) return;
    let stop = false;
    const tick = () =>
      fetchLastAttempt(token).then((next) => {
        if (!stop) setAttempt(next);
      });
    tick();
    const id = setInterval(tick, ATTEMPT_POLL_MS);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [available, token]);

  return attempt;
}

function LastAttemptRow({ attempt, now }: { attempt: LastAttempt | null; now: Date }) {
  if (!attempt) return null;
  const { tone, headline } = describeOutcome(attempt);
  // A failure explains itself; a success has counts instead. Never both.
  const detail = attempt.reason ?? attempt.summary;
  // The hourly job may be waiting on purpose. Without saying so this reads the
  // same whether it is about to try again or has decided not to for the next
  // twelve hours.
  const until = holdUntil(attempt, now);
  const failures = attempt.failures ?? 1;

  return (
    <Fact
      name="Last Attempt"
      value={
        <>
          <span data-up={tone === 'good' ? '' : undefined} data-down={tone === 'bad' ? '' : undefined}>
            {headline}
          </span>
          , {when(attempt.at)}
        </>
      }
      note={
        <>
          {timeAgo(attempt.at)}, {TRIGGER_LABEL[attempt.trigger]}.{detail && ` ${detail}`}
          {attempt.hint && ` ${attempt.hint}`}
          {until &&
            ` Holding off until ${until.toLocaleString([], { hour: 'numeric', minute: '2-digit' })}: ` +
              `${failures} failure${failures === 1 ? '' : 's'} in a row, so the hourly job is backing ` +
              'off rather than retrying. Update Now still runs immediately.'}
        </>
      }
    />
  );
}

/** Who set the run going, said the way you'd say it out loud. */
const TRIGGER_LABEL: Record<LastAttempt['trigger'], string> = {
  automatic: 'the daily job',
  scheduled: 'a scheduled one-off',
  manual: 'started by hand',
};

/**
 * The verdict line, and how loudly to say it.
 *
 * Only a run that read nothing is a failure. A run that was stopped on purpose,
 * or one that found today's work already done, is the tracker behaving — and
 * colouring those red would train you to ignore the colour that matters.
 */
function describeOutcome(attempt: LastAttempt): {
  tone: 'good' | 'plain' | 'bad';
  headline: string;
} {
  switch (attempt.outcome) {
    case 'ok':
      return { tone: 'good', headline: 'Succeeded' };
    case 'skipped':
      return { tone: 'plain', headline: 'Nothing to do' };
    case 'cancelled':
      return { tone: 'plain', headline: 'Stopped' };
    case 'unpublished':
      return { tone: 'bad', headline: 'Pulled, but not published' };
    default:
      return { tone: 'bad', headline: 'Failed' };
  }
}

/**
 * When the unattended job is holding off until, or null when it isn't.
 *
 * A record written before backoff existed carries no `retryAfter`, and one
 * whose hold has expired is no different from one that never had it — both
 * read as "free to run", never as a hold of unknown length.
 */
function holdUntil(attempt: LastAttempt | null, now: Date): Date | null {
  if (!attempt?.retryAfter) return null;
  const until = new Date(attempt.retryAfter);
  if (Number.isNaN(until.getTime()) || until <= now) return null;
  return until;
}
