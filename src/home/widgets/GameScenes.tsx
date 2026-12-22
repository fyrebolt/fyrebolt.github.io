// ===== Poster art for the games =====
//
// Drawn, not screenshotted: a frame of each game with everything but the idea
// taken out, in the game's own colours, so it stays sharp at any size.

const DRIFT_GRID = Array.from({ length: 13 }, (_, i) => i);

/** The arena floor, mid-warp, with the pointer sliding off its own path. */
export function DriftScene() {
  return (
    <svg className="scene" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sc-drift" x1="0" y1="0" x2="0.4" y2="1">
          <stop stopColor="#2a2f7a" />
          <stop offset="0.55" stopColor="#12163f" />
          <stop offset="1" stopColor="#070914" />
        </linearGradient>
        <radialGradient id="sc-orb">
          <stop stopColor="#d8fbff" />
          <stop offset="0.3" stopColor="#5ae3ff" />
          <stop offset="1" stopColor="#5ae3ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sc-hunter">
          <stop stopColor="#ffd3dc" />
          <stop offset="0.32" stopColor="#ff4d6d" />
          <stop offset="1" stopColor="#ff4d6d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill="url(#sc-drift)" d="M0 0h300v300H0z" />
      <g fill="none" stroke="#8fa0ff" strokeOpacity="0.2" strokeWidth="1">
        {DRIFT_GRID.map((i) => {
          const p = i * 30 - 30;
          const b = 26 * Math.sin((i / 12) * Math.PI);
          return (
            <g key={i}>
              <path d={`M${p} -10C${p + b} 90 ${p - b} 200 ${p + b * 0.6} 310`} />
              <path d={`M-10 ${p}C90 ${p - b} 200 ${p + b} 310 ${p - b * 0.6}`} />
            </g>
          );
        })}
      </g>
      <circle cx="70" cy="66" r="26" fill="url(#sc-orb)" />
      <circle cx="238" cy="54" r="19" fill="url(#sc-orb)" />
      <circle cx="206" cy="150" r="15" fill="url(#sc-orb)" fillOpacity="0.85" />
      <circle cx="54" cy="158" r="30" fill="url(#sc-hunter)" />
      <path
        d="M66 66C120 60 116 120 150 112S196 84 176 134"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.34"
        strokeWidth="2"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      <g>
        {[
          { x: 122, y: 78, c: '#ff5fa8', o: 0.5 },
          { x: 134, y: 89, c: '#46d7ff', o: 0.65 },
          { x: 147, y: 101, c: '#fff', o: 1 },
        ].map((g) => (
          <path
            key={g.c}
            transform={`translate(${g.x} ${g.y}) scale(1.15)`}
            d="M0 0v44.5c0 2.1 2.5 3.2 4 1.7l10-9.7 6.6 15.3c.6 1.4 2.2 2 3.6 1.4l5.2-2.3c1.4-.6 2-2.2 1.4-3.6L24.2 32.2h13.5c2.2 0 3.2-2.6 1.7-4.1L4.2-1.7C2.7-3.1 0-2.1 0 0z"
            fill={g.c}
            fillOpacity={g.o}
          />
        ))}
      </g>
    </svg>
  );
}

/** One performer on the mark, standing on the takes that came before. */
export function RetakeScene() {
  return (
    <svg className="scene" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sc-set" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#33405f" />
          <stop offset="1" stopColor="#0c0f1a" />
        </linearGradient>
        <linearGradient id="sc-beam" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffe9b8" stopOpacity="0.62" />
          <stop offset="1" stopColor="#ffe9b8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sc-set)" d="M0 0h300v300H0z" />
      <path fill="url(#sc-beam)" d="M176 0h28l64 218H112z" />
      <path fill="#1b2338" d="M0 206h96v94H0zM214 150h86v150h-86z" />
      <path fill="#3b4a70" d="M0 206h96v6H0zM214 150h86v6h-86z" />
      <path fill="#1b2338" d="M96 252h118v48H96z" />
      <path fill="#2c3856" d="M96 252h118v5H96z" />
      <g>
        {[
          { x: 128, y: 214, o: 0.28 },
          { x: 150, y: 176, o: 0.5 },
          { x: 172, y: 138, o: 1 },
        ].map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`} opacity={p.o}>
            <rect width="30" height="38" rx="9" fill={i === 2 ? '#ff6257' : '#8fd8ff'} />
            <rect x="15" y="9" width="4.5" height="9" rx="2.25" fill="#0c0f1a" />
            <rect x="22.5" y="9" width="4.5" height="9" rx="2.25" fill="#0c0f1a" />
          </g>
        ))}
      </g>
      <path d="M262 150v-46" stroke="#c9d3ea" strokeWidth="3" strokeLinecap="round" />
      <path d="M263.5 105h25l-7 8.5 7 8.5h-25z" fill="#ffd60a" />
    </svg>
  );
}

/** A post worth stopping for, between two that aren't. */
export function DoomscrollScene() {
  return (
    <svg className="scene" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sc-feed" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#5b2a86" />
          <stop offset="0.6" stopColor="#25154d" />
          <stop offset="1" stopColor="#0b0920" />
        </linearGradient>
      </defs>
      <path fill="url(#sc-feed)" d="M0 0h300v300H0z" />
      <g transform="rotate(-6 150 120)">
        <g opacity="0.75">
          <rect x="62" y="-46" width="176" height="84" rx="18" fill="#ff4d6d" />
          <path stroke="#fff" strokeOpacity="0.85" strokeWidth="7" strokeLinecap="round" d="M84 16h92" />
        </g>
        <rect x="50" y="54" width="200" height="104" rx="20" fill="#fff" />
        <circle cx="80" cy="84" r="13" fill="#ffc400" />
        <path stroke="#1c1433" strokeOpacity="0.8" strokeWidth="7" strokeLinecap="round" d="M106 79h72" />
        <path stroke="#1c1433" strokeOpacity="0.28" strokeWidth="6" strokeLinecap="round" d="M106 92h44" />
        <path stroke="#1c1433" strokeOpacity="0.18" strokeWidth="7" strokeLinecap="round" d="M71 118h158M71 137h112" />
        <g opacity="0.75">
          <rect x="62" y="174" width="176" height="84" rx="18" fill="#ff4d6d" />
          <path stroke="#fff" strokeOpacity="0.85" strokeWidth="7" strokeLinecap="round" d="M84 200h116" />
        </g>
      </g>
      <g fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m266 92 11-11 11 11M266 128l11 11 11-11" />
      </g>
    </svg>
  );
}
