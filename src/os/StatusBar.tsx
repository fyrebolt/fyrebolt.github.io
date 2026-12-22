import { useEffect, useState } from 'react';
import { appById } from './apps';
import { useNow, useOS } from './hooks';
import { stage } from './stage';
import { usePull } from './usePull';

interface BatteryManager extends EventTarget {
  level: number;
  charging: boolean;
}

/** The visitor's actual battery, where the browser will say. */
function useBattery(): { level: number; charging: boolean } | null {
  const [state, setState] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> };
    let battery: BatteryManager | null = null;
    let gone = false;
    const read = () => battery && setState({ level: battery.level, charging: battery.charging });
    nav
      .getBattery?.()
      .then((b) => {
        if (gone) return;
        battery = b;
        b.addEventListener('levelchange', read);
        b.addEventListener('chargingchange', read);
        read();
      })
      .catch(() => {});
    return () => {
      gone = true;
      battery?.removeEventListener('levelchange', read);
      battery?.removeEventListener('chargingchange', read);
    };
  }, []);
  return state;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const read = () => setOnline(navigator.onLine);
    window.addEventListener('online', read);
    window.addEventListener('offline', read);
    return () => {
      window.removeEventListener('online', read);
      window.removeEventListener('offline', read);
    };
  }, []);
  return online;
}

/**
 * The strip along the top. Nothing in it is decoration: the time, the
 * connection and the battery are all the visitor's own.
 */
export default function StatusBar() {
  const now = useNow();
  const battery = useBattery();
  const online = useOnline();
  const returnTo = useOS((s) => (s.view === 'app' ? s.returnTo : null));
  const controls = useOS((s) => s.panel === 'control');
  const pull = usePull('control');
  const from = appById(returnTo);
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const date = now
    .toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
    .replace(',', '');

  return (
    <div className="status">
      <div className="status-side">
        <span className="status-time">{time}</span>
        {from ? (
          <button className="status-back" onClick={() => stage.step(-1)}>
            <svg viewBox="0 0 8 12" aria-hidden>
              <path d="M7 .9v10.2a.5.5 0 0 1-.84.37L.7 6.37a.5.5 0 0 1 0-.74L6.16.53A.5.5 0 0 1 7 .9z" fill="currentColor" />
            </svg>
            {from.label}
          </button>
        ) : (
          <span className="status-date">{date}</span>
        )}
      </div>
      {/* Pull it down, or click it, for Control Center. */}
      <button
        className="status-side status-panel"
        aria-label="Control Center"
        aria-expanded={controls}
        {...pull}
      >
        <Wifi on={online} />
        {battery && <span className="status-percent">{Math.round(battery.level * 100)}%</span>}
        <Battery level={battery?.level ?? 1} charging={battery?.charging ?? false} />
      </button>
    </div>
  );
}

/** Three concentric bands and a point, cut from one 90° wedge. */
function Wifi({ on }: { on: boolean }) {
  return (
    <svg className="status-wifi" viewBox="0 0 17 12" role="img" aria-label={on ? 'Online' : 'Offline'}>
      <g fill="none" stroke="currentColor" strokeWidth="2.05" strokeOpacity={on ? 1 : 0.35}>
        <path d="M1.08 4.33a10.5 10.5 0 0 1 14.84 0" />
        <path d="M3.66 6.9a6.85 6.85 0 0 1 9.68 0" />
      </g>
      <path
        fill="currentColor"
        fillOpacity={on ? 1 : 0.35}
        d="M8.5 11.75 5.85 9.08a3.75 3.75 0 0 1 5.3 0z"
      />
    </svg>
  );
}

function Battery({ level, charging }: { level: number; charging: boolean }) {
  const width = 1.9 + Math.max(0.06, Math.min(1, level)) * 19.2;
  const color = charging ? '#34c759' : level <= 0.2 ? '#ff3b30' : 'currentColor';
  return (
    <svg className="status-battery" viewBox="0 0 27 13" role="img" aria-label="Battery">
      <rect x="0.5" y="0.5" width="23.5" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity="0.42" />
      <path d="M25.5 4.5v4c.8-.33 1.3-1.12 1.3-2s-.5-1.67-1.3-2z" fill="currentColor" fillOpacity="0.48" />
      <rect x="2" y="2" width={width - 0.6} height="9" rx="2.5" fill={color} />
      {charging && (
        <path
          d="M13.7 1.6 8.9 7.1h3.1l-1 4.3 4.9-5.6h-3.1z"
          fill="#fff"
          stroke="rgba(0,0,0,.35)"
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
