import { useMemo } from 'react';

export default function AtmosphericBackdrop({ rainLikely, hasData }) {
  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37 + 11) % 100}%`,
        top: `${(i * 53 + 7) % 100}%`,
        delay: `${((i * 0.43) % 6).toFixed(2)}s`,
        duration: `${(rainLikely ? 1.1 + (i % 5) * 0.25 : 6 + (i % 6) * 1.4).toFixed(2)}s`,
        size: 2 + (i % 3),
      })),
    [rainLikely]
  );

  const mode = !hasData ? 'cosmic' : rainLikely ? 'rain' : 'clear';

  return (
    <div className={`backdrop backdrop-${mode}`} aria-hidden="true">
      {/* Animated Aurora / Horizon Orbs */}
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />

      {/* Subtle Travel Cartography Grid & Flight Arcs */}
      <svg className="topo-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="gridFade" cx="50%" cy="35%" r="68%">
            <stop offset="0%" stopColor="white" stopOpacity="0.65" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="topoMask">
            <rect width="1440" height="900" fill="url(#gridFade)" />
          </mask>
          <linearGradient id="arcGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="arcGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0" />
            <stop offset="50%" stopColor="#34d399" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g mask="url(#topoMask)">
          {/* Latitude / Longitude curves */}
          {[140, 260, 380, 500, 620, 740].map((y) => (
            <path
              key={`lat-${y}`}
              d={`M -40 ${y} Q 720 ${y - 55} 1480 ${y}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.09"
              strokeWidth="1"
            />
          ))}
          {[180, 380, 580, 780, 980, 1180].map((x) => (
            <path
              key={`lon-${x}`}
              d={`M ${x} -30 Q ${x + 70} 450 ${x - 30} 930`}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeWidth="1"
            />
          ))}

          {/* Animated Travel Arcs */}
          <path
            className="flight-arc"
            d="M 140 580 Q 520 170 980 340"
            fill="none"
            stroke="url(#arcGrad1)"
            strokeWidth="2"
          />
          <path
            className="flight-arc flight-arc-delayed"
            d="M 360 720 Q 820 220 1290 480"
            fill="none"
            stroke="url(#arcGrad2)"
            strokeWidth="1.8"
          />

          {/* Pulsing City Waypoints */}
          {[
            [140, 580],
            [980, 340],
            [360, 720],
            [1290, 480],
            [680, 260],
          ].map(([cx, cy], idx) => (
            <g key={`wp-${idx}`}>
              <circle cx={cx} cy={cy} r="3.5" fill="#38bdf8" fillOpacity="0.8" />
              <circle cx={cx} cy={cy} r="10" fill="none" stroke="#38bdf8" strokeOpacity="0.35" className="pulse-ring" />
            </g>
          ))}
        </g>
      </svg>

      {/* Weather-reactive Particles: Rain streaks OR Glowing Starlight/Fireflies */}
      <div className="particle-layer">
        {particles.map((p) => (
          <span
            key={p.id}
            className={rainLikely && hasData ? 'rain-streak' : 'glow-mote'}
            style={{
              left: p.left,
              top: rainLikely && hasData ? '-12%' : p.top,
              animationDelay: p.delay,
              animationDuration: p.duration,
              '--mote-size': `${p.size}px`,
            }}
          />
        ))}
      </div>

      <div className="backdrop-vignette" />
    </div>
  );
}
