import summary from 'virtual:follower-summary';
import AppArt from '../../os/AppArt';
import { useNow } from '../../os/hooks';

const W = 260;
const H = 56;

/** Older than this, in days, and a count should say when it is from. */
const STALE = 14;

/**
 * Follower count, how it has moved lately, and the shape of the whole history.
 * The full chart — with dates, and names — is one tap away.
 */
export default function InstagramWidget() {
  const now = useNow();
  if (!summary) {
    return (
      <a className="w-instagram" href="/instagram/">
        <span className="w-label">Followers</span>
      </a>
    );
  }
  const { followers, delta, days, since, trend } = summary;
  const max = Math.max(...trend);
  const points = trend.map((n, i) => ({
    x: 3 + (i / Math.max(1, trend.length - 1)) * (W - 8),
    y: H - 3 - (n / max) * (H - 8),
  }));
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  const end = points[points.length - 1];
  const counted = new Date(summary.asOf);
  const old = now.getTime() - counted.getTime() > STALE * 86_400_000;
  const when = counted.toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <a
      className="w-instagram"
      href="/instagram/"
      aria-label={`Instagram: ${followers.toLocaleString()} followers${old ? ` on ${when}` : ''}${
        delta === null ? '' : `, ${signed(delta)} in ${days} days`
      }`}
    >
      <span className="w-instagram-head">
        <span className="w-label">Followers{old && <i> on {when}</i>}</span>
        <span className="w-mini-icon">
          <AppArt id="instagram" />
        </span>
      </span>
      <span className="w-instagram-row">
        <span className="w-instagram-value">{followers.toLocaleString()}</span>
        {delta !== null && (
          <span className="w-instagram-delta">
            <b data-sign={Math.sign(delta)}>{signed(delta)}</b> in {days} days
          </span>
        )}
      </span>
      <span className="w-instagram-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="w-ig-fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--ig-line)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--ig-line)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L${end.x} ${H}L${points[0].x} ${H}Z`} fill="url(#w-ig-fill)" />
          <path d={line} className="w-instagram-line" />
        </svg>
        <i
          className="w-instagram-dot"
          style={{ left: `${(end.x / W) * 100}%`, top: `${(end.y / H) * 100}%` }}
        />
        <small>{since}</small>
      </span>
    </a>
  );
}

function signed(n: number): string {
  return n > 0 ? `+${n.toLocaleString()}` : n < 0 ? `−${Math.abs(n).toLocaleString()}` : '±0';
}
