import { useMemo } from 'react';
import { Group } from '../ios';
import Sheet from '../ios/Sheet';
import { Fact } from '../tracker/Data';
import { ordinal } from '../tracker/names';
import { Monogram } from '../tracker/People';
import { buildRanks, exactDate, insightFor, timeAgo, type Insight, type TrackerData } from './data';

/** Beyond this the list of visits is just a list. */
const VISITS = 20;

/**
 * One person, in a sheet.
 *
 * Everything here comes from the tracker's own records — dates, positions,
 * recorded events, and every time this person has viewed your profile. There's
 * no live-lookup tier like the Instagram sheet has: LinkedIn returns a login
 * wall to anything that isn't an authenticated voyager call, so a "fetch their
 * current headline" button would either need the session cookie in the browser
 * or would simply fail. The daily pull already refreshes headlines.
 */
export default function ProfileSheet({
  id,
  data,
  onClose,
}: {
  id: string;
  data: TrackerData;
  onClose: () => void;
}) {
  const ranks = useMemo(() => buildRanks(data.connections ?? []), [data.connections]);
  const insight = useMemo(() => insightFor(id, data, ranks), [id, data, ranks]);
  const { views, events } = insight;

  const linkable = !insight.id.startsWith('name:');
  const name = insight.name ?? insight.id;
  const standing = [
    insight.connected && 'Connected',
    insight.followsYou && 'Follows you',
    views.length > 0 && `Viewed you ${views.length === 1 ? 'once' : `${views.length} times`}`,
  ].filter(Boolean);

  return (
    <Sheet title={name} onClose={onClose}>
      <header className="tk-card">
        <Monogram name={name} size={84} />
        <h3>{name}</h3>
        {insight.headline && <p>{insight.headline}</p>}
        <p className="tk-tags">{[insight.location, ...standing].filter(Boolean).join(' · ')}</p>
        {linkable && (
          <p>
            <a
              href={`https://www.linkedin.com/in/${insight.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              linkedin.com/in/{insight.id}
            </a>
          </p>
        )}
      </header>

      <Relationship insight={insight} />

      {views.length > 0 && (
        <Group
          title="Profile Views"
          flush
          note={views.length > VISITS && `And ${views.length - VISITS} before those.`}
        >
          <dl>
            {views.slice(0, VISITS).map((v, i) => (
              <Fact key={`${v.t}-${i}`} name={exactDate(v.t)} value={timeAgo(v.t)} />
            ))}
          </dl>
        </Group>
      )}

      {events.length > 0 && (
        <Group title="Recorded Activity" flush>
          <dl>
            {events.map((e, i) => (
              <Fact
                key={`${e.kind}-${e.t}-${i}`}
                name={describe(e.kind, e.dir)}
                value={exactDate(e.t)}
              />
            ))}
          </dl>
        </Group>
      )}
    </Sheet>
  );
}

function describe(kind: string, dir?: 'in' | 'out'): string {
  if (kind === 'connect') return 'You connected';
  if (kind === 'disconnect') return 'You were disconnected';
  if (kind === 'follow') return dir === 'out' ? 'You followed them' : 'They followed you';
  return dir === 'out' ? 'You unfollowed them' : 'They unfollowed you';
}

function Relationship({ insight }: { insight: Insight }) {
  const { connected, connectedAt, connectionRank, connectionTotal } = insight;
  return (
    <Group
      flush
      note={
        connectionRank &&
        'Counted among people who are still connected. Anyone who has since disconnected isn’t in the data, so a true all-time place can’t be recovered.'
      }
    >
      <dl>
        <Fact
          name="Connected"
          value={connected ? exactDate(connectedAt) || 'Date unknown' : 'No'}
          note={
            connectionRank &&
            `Your ${ordinal(connectionRank)} connection of ${connectionTotal.toLocaleString()}`
          }
        />
        <Fact
          name="Follows you"
          value={
            insight.followsYou
              ? insight.followedYouAt
                ? `Since ${exactDate(insight.followedYouAt)}`
                : 'Yes'
              : 'No'
          }
        />
      </dl>
    </Group>
  );
}
