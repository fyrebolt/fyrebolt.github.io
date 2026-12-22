import { useEffect, useMemo, useState } from 'react';
import { Group } from '../ios';
import Sheet from '../ios/Sheet';
import { ordinal } from '../tracker/names';
import { Monogram, Verified } from '../tracker/People';
import { fetchAvatar, fetchProfileInfo, loadToken, probeAgent, type LiveProfile } from './agent';
import { buildRanks, exactDate, insightFor, type Insight, type TrackerData } from './data';

/**
 * One account, in a sheet.
 *
 * Two tiers of information, deliberately kept distinct:
 *  • what the tracker knows — dates, positions, recorded events. Always present,
 *    works on any device, and is the part nothing else can tell you.
 *  • what Instagram knows right now — picture, bio, counts. Fetched through the
 *    local agent, so it appears only on the machine running it.
 */
export default function ProfileSheet({
  username,
  data,
  onClose,
}: {
  username: string;
  data: TrackerData;
  onClose: () => void;
}) {
  const followerRanks = useMemo(() => buildRanks(data.followers ?? []), [data.followers]);
  const followingRanks = useMemo(() => buildRanks(data.following ?? []), [data.following]);
  const insight = useMemo(
    () => insightFor(username, data, followerRanks, followingRanks),
    [username, data, followerRanks, followingRanks],
  );

  const [live, setLive] = useState<LiveProfile | null>(null);
  const [asking, setAsking] = useState(() => loadToken() !== null);
  const [picture, setPicture] = useState<string | null>(null);

  useEffect(() => {
    // No state resets here: the sheet is keyed on username by its parent, so a
    // different profile remounts with fresh initial state.
    let alive = true;
    let objectUrl: string | null = null;

    (async () => {
      const token = loadToken();
      if (!token) return;
      const info = (await probeAgent()) ? await fetchProfileInfo(token, username) : null;
      if (!alive) return;
      setLive(info);
      setAsking(false);
      if (info?.pic) {
        const blob = await fetchAvatar(token, info.pic);
        if (!alive) {
          if (blob) URL.revokeObjectURL(blob);
          return;
        }
        objectUrl = blob;
        setPicture(blob);
      }
    })();

    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [username]);

  const name = live?.fullName || insight.name;
  const standing = [
    insight.followsYou && insight.youFollow
      ? 'Mutual'
      : insight.followsYou
        ? 'You don’t follow back'
        : insight.youFollow
          ? 'Doesn’t follow you back'
          : 'No longer connected',
    (live?.private ?? insight.private) && 'Private account',
    live?.notFound && 'Instagram has no such account any more',
  ].filter(Boolean);

  return (
    <Sheet title={`@${insight.username}`} onClose={onClose}>
      <header className="tk-card">
        <Monogram name={name || insight.username} src={picture} size={84} />
        <h3>
          {name || insight.username} {(live?.verified ?? insight.verified) && <Verified />}
        </h3>
        <a
          href={`https://instagram.com/${insight.username}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          @{insight.username}
        </a>
        {live?.bio && <p>{live.bio}</p>}
        <p className="tk-tags">{standing.join(' · ')}</p>
        {live && !live.notFound && (
          <div className="tk-counts">
            <Count label="Posts" value={live.posts} />
            <Count label="Followers" value={live.followers} />
            <Count label="Following" value={live.following} />
          </div>
        )}
        {asking && <p className="tk-tags">Asking Instagram…</p>}
      </header>

      <Relationship insight={insight} />

      {insight.events.length > 0 && (
        <Group title="Recorded Activity" flush>
          <dl>
            {insight.events.map((e, i) => (
              <div className="ios-row tk-fact" key={`${e.kind}-${e.t}-${i}`}>
                <dt>
                  {e.dir === 'out'
                    ? `You ${e.kind === 'follow' ? 'followed' : 'unfollowed'} them`
                    : `They ${e.kind === 'follow' ? 'followed' : 'unfollowed'} you`}
                </dt>
                <dd>{exactDate(e.t)}</dd>
              </div>
            ))}
          </dl>
        </Group>
      )}
    </Sheet>
  );
}

function Relationship({ insight }: { insight: Insight }) {
  const { followerRank, followingRank } = insight;
  return (
    <Group
      flush
      note={
        (followerRank || followingRank) &&
        'Counted among people who are still there. Anyone who followed and later left isn’t in the data, so a true all-time place can’t be recovered.'
      }
    >
      <dl>
        <div className="ios-row tk-fact">
          <dt>{insight.followsYou ? 'Followed you' : 'Follows you'}</dt>
          <dd>
            {!insight.followsYou
              ? 'No'
              : insight.followedYouAt
                ? exactDate(insight.followedYouAt)
                : 'Date unknown'}
            {followerRank && (
              <small>
                Your {ordinal(followerRank)} follower of {insight.followerTotal.toLocaleString()}
              </small>
            )}
          </dd>
        </div>
        <div className="ios-row tk-fact">
          <dt>{insight.youFollow ? 'You followed them' : 'You follow them'}</dt>
          <dd>
            {!insight.youFollow
              ? 'No'
              : insight.youFollowedAt
                ? exactDate(insight.youFollowedAt)
                : 'Date unknown'}
            {followingRank && (
              <small>
                Your {ordinal(followingRank)} follow of {insight.followingTotal.toLocaleString()}
              </small>
            )}
          </dd>
        </div>
      </dl>
    </Group>
  );
}

function Count({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <b>{value == null ? '—' : value.toLocaleString()}</b>
      <small>{label}</small>
    </div>
  );
}
