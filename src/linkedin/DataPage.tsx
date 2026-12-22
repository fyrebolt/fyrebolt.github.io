import AppShell from '../ios/AppShell';
import { Back, Group } from '../ios';
import { ExportGroup, Fact, Late, type ImportState } from '../tracker/Data';
import { staleness, timeAgo, type TrackerData } from './data';

/** Where the numbers come from, and everything that can be done about it. */
export default function DataPage({
  data,
  state,
  local,
  onBack,
  onFiles,
  onDownload,
  onClear,
}: {
  data: TrackerData | null;
  state: ImportState;
  /** This browser has imported data of its own. */
  local: boolean;
  onBack: () => void;
  onFiles: (files: File[]) => void;
  onDownload: () => void;
  onClear: () => void;
}) {
  const live = data !== null && !data.sample;
  const { hours, level } = live ? staleness(data.generatedAt) : { hours: 0, level: 'ok' };

  return (
    <AppShell
      title="Data and Updates"
      maxWidth={760}
      left={<Back to="LinkedIn Tracker" onClick={onBack} />}
    >
      {/* More urgent than the Instagram one: a follower missed today is still
          there tomorrow, but LinkedIn drops viewers off the list within days. */}
      {level !== 'ok' && (
        <Late hours={hours}>
          Profile views from since then are gone for good. The usual cause is an expired{' '}
          <code>li_at</code> cookie. To check: <code>./scripts/linkedin-schedule.sh status</code>
        </Late>
      )}
      {data && (
        <Group title="Updates" flush>
          <dl>
            {data.sample ? (
              <Fact
                name="Showing"
                value="Sample data"
                note="Made up, to show what the app does. An import replaces it."
              />
            ) : (
              <Fact
                name="Collected"
                value={new Date(data.generatedAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                note={timeAgo(data.generatedAt)}
              />
            )}
            <Fact
              name="Holding"
              value={`${(data.connections?.length ?? 0).toLocaleString()} connections, ${(data.followers?.length ?? 0).toLocaleString()} followers, ${(data.views?.length ?? 0).toLocaleString()} views`}
            />
          </dl>
        </Group>
      )}
      <ExportGroup
        title="LinkedIn’s Own Export"
        accept=".zip,.csv,.json,application/zip,text/csv,application/json"
        note={
          <>
            Brings real connection dates, back to the day you joined. In LinkedIn’s settings, under
            Data privacy, choose Get a copy of your data. Drop the <code>.zip</code> anywhere on this
            app, or just <code>Connections.csv</code> and <code>Followers.csv</code>. It is read here
            in your browser; email addresses are dropped and never stored.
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
