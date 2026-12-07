import React, { useId } from 'react';

// The bestiary: every foe is drawn like a hand-tinted engraving. An ink
// outline, a watercolour wash in the foe's hue, and cross-hatching on the
// shadow side, all run through a slight displacement so no line is perfectly
// straight. `mood` is idle | angry | dead.
const INK = '#2a1d14';

const Eye = ({ x, y, r = 6, glow, angry, dead, tilt = 0 }) => (
  <g transform={`rotate(${tilt} ${x} ${y})`}>
    {dead ? (
      <path d={`M${x - r} ${y - r} L${x + r} ${y + r} M${x + r} ${y - r} L${x - r} ${y + r}`} stroke="#a3311e" strokeWidth="3" strokeLinecap="round" />
    ) : (
      <>
        <path d={`M${x - r * 1.5} ${y} Q${x} ${y - r * 1.3} ${x + r * 1.5} ${y} Q${x} ${y + r * 1.3} ${x - r * 1.5} ${y} Z`} fill="#f3ead6" stroke={INK} strokeWidth="1.8" />
        <circle cx={x} cy={y} r={r * 0.62} fill={glow} className="dg-eye-glow" />
        <circle cx={x} cy={y} r={r * 0.28} fill={INK} />
        {angry && <path d={`M${x - r * 1.7} ${y - r * 1.5} L${x + r * 1.5} ${y - r * 0.7}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />}
      </>
    )}
  </g>
);

// Each body: `shape` is the silhouette (used for the wash, the hatching clip
// and the outline), `parts` are inked details drawn on top.
function body(kind, { glow, angry, dead }) {
  const e = (x, y, r, tilt) => <Eye x={x} y={y} r={r} glow={glow} angry={angry} dead={dead} tilt={tilt} />;
  switch (kind) {
    case 'ghost':
      return {
        shape: <path d="M100 18 C142 18 160 56 157 96 C155 126 166 150 178 172 C160 162 151 174 137 163 C126 175 113 161 100 173 C87 161 74 175 63 163 C49 174 40 162 22 172 C34 150 45 126 43 96 C40 56 58 18 100 18 Z" />,
        parts: (
          <>
            <path d="M64 70 C70 44 130 44 136 70 C138 96 122 112 100 112 C78 112 62 96 64 70 Z" fill={INK} />
            {e(84, 80, 5.5, -6)}{e(116, 80, 5.5, 6)}
            <path d="M58 120 C66 140 60 156 63 163 M142 120 C134 140 140 156 137 163 M100 120 C102 140 98 158 100 173" stroke={INK} strokeWidth="1.4" fill="none" opacity="0.7" />
            <path d="M46 104 C30 112 24 128 16 132 C28 134 40 126 50 118 M154 104 C170 112 176 128 184 132 C172 134 160 126 150 118" stroke={INK} strokeWidth="2.2" fill="none" />
          </>
        ),
      };
    case 'golem':
      return {
        shape: <path d="M60 40 L140 40 L150 60 L176 72 L178 128 L160 132 L156 160 L118 162 L112 146 L88 146 L82 162 L44 160 L40 132 L22 128 L24 72 L50 60 Z" />,
        parts: (
          <>
            <path d="M50 60 L150 60 M40 100 L160 100 M24 72 L50 72 L50 128 M176 72 L150 72 L150 128 M70 100 L66 146 M130 100 L134 146 M100 100 L100 146" stroke={INK} strokeWidth="1.8" fill="none" />
            <path d="M72 50 L80 56 M120 46 L128 54 L124 58 M34 90 L42 96 M160 110 L168 116 M90 120 L96 128 L92 134" stroke={INK} strokeWidth="1.3" fill="none" />
            <rect x="72" y="66" width="56" height="22" fill={INK} />
            {e(86, 77, 5)}{e(114, 77, 5)}
            <path d="M92 112 L100 104 L108 112 L100 120 Z M100 104 L100 120" stroke={glow} strokeWidth="2" fill="none" className="dg-rune" />
          </>
        ),
      };
    case 'eye':
      return {
        shape: (
          <>
            <circle cx="100" cy="102" r="58" />
            {[-56, -28, 0, 28, 56].map((dx, k) => <circle key={k} cx={100 + dx} cy={dx === 0 ? 22 : Math.abs(dx) > 40 ? 44 : 30} r="9" />)}
          </>
        ),
        parts: (
          <>
            {[-56, -28, 0, 28, 56].map((dx, k) => {
              const ty = dx === 0 ? 22 : Math.abs(dx) > 40 ? 44 : 30;
              return (
                <g key={k} className="dg-stalk" style={{ animationDelay: `${k * 0.22}s` }}>
                  <path d={`M${100 + dx * 0.45} 52 Q${100 + dx * 0.8} ${ty + 16} ${100 + dx} ${ty + 8}`} stroke={INK} strokeWidth="3" fill="none" />
                  {e(100 + dx, ty, 4)}
                </g>
              );
            })}
            {dead ? e(100, 98, 16) : (
              <g>
                <circle cx="100" cy="98" r="24" fill="#f3ead6" stroke={INK} strokeWidth="2.4" />
                <circle cx="100" cy="98" r="15" fill={glow} className="dg-eye-glow" />
                {Array.from({ length: 16 }, (_, k) => <line key={k} x1="100" y1="98" x2={100 + 15 * Math.cos((k * Math.PI) / 8)} y2={98 + 15 * Math.sin((k * Math.PI) / 8)} stroke={INK} strokeWidth="0.8" opacity="0.6" />)}
                <ellipse cx="100" cy="98" rx="5" ry="11" fill={INK} />
                {angry && <path d="M70 70 Q100 82 130 70" stroke={INK} strokeWidth="4" fill="none" />}
              </g>
            )}
            <path d="M68 138 Q84 150 100 144 Q116 150 132 138" stroke={INK} strokeWidth="2.6" fill="none" />
            <path d="M80 142 l3 8 l3 -7 M96 145 l3 8 l3 -8 M112 143 l3 8 l3 -8" fill="#f3ead6" stroke={INK} strokeWidth="1.2" />
          </>
        ),
      };
    case 'bat':
      return {
        shape: (
          <>
            <path className="dg-wing dg-wing--l" d="M92 92 C70 60 40 48 10 54 C20 70 18 86 12 100 C24 94 34 100 38 112 C48 102 60 104 66 116 C72 104 84 102 92 108 Z" />
            <path className="dg-wing dg-wing--r" d="M108 92 C130 60 160 48 190 54 C180 70 182 86 188 100 C176 94 166 100 162 112 C152 102 140 104 134 116 C128 104 116 102 108 108 Z" />
            <ellipse cx="100" cy="108" rx="28" ry="40" />
            <path d="M80 80 L74 46 L94 72 Z M120 80 L126 46 L106 72 Z" />
          </>
        ),
        parts: (
          <>
            <path className="dg-wing dg-wing--l" d="M92 92 L10 54 M84 98 L12 100 M76 104 L38 112 M70 108 L66 116" stroke={INK} strokeWidth="1.3" fill="none" />
            <path className="dg-wing dg-wing--r" d="M108 92 L190 54 M116 98 L188 100 M124 104 L162 112 M130 108 L134 116" stroke={INK} strokeWidth="1.3" fill="none" />
            {e(88, 96, 5.5, -10)}{e(112, 96, 5.5, 10)}
            <path d="M88 118 Q100 128 112 118" stroke={INK} strokeWidth="2.2" fill="none" />
            <path d="M92 120 l2 9 l3 -7 M105 121 l3 7 l2 -9" fill="#f3ead6" stroke={INK} strokeWidth="1.2" />
            <path d="M90 146 l-4 12 M110 146 l4 12" stroke={INK} strokeWidth="2.4" />
          </>
        ),
      };
    case 'wyrm':
      return {
        shape: (
          <>
            <ellipse cx="62" cy="146" rx="46" ry="20" />
            <ellipse cx="112" cy="128" rx="42" ry="20" />
            <path d="M120 120 C150 110 150 80 134 64 L112 76 C122 90 116 102 104 110 Z" />
            <path d="M96 40 C120 26 160 34 168 56 C172 70 156 78 140 76 L112 82 C96 82 84 66 96 40 Z" />
          </>
        ),
        parts: (
          <>
            {[30, 46, 62, 78, 94].map((x) => <path key={x} d={`M${x} 136 q6 6 0 14`} stroke={INK} strokeWidth="1.2" fill="none" />)}
            {[90, 106, 122, 138].map((x) => <path key={x} d={`M${x} 118 q6 6 0 14`} stroke={INK} strokeWidth="1.2" fill="none" />)}
            <path d="M140 76 L168 62 M150 74 l4 8 l4 -8 M160 70 l3 7 l3 -8" stroke={INK} strokeWidth="1.6" fill="#f3ead6" />
            {e(124, 50, 5.5, 8)}
            <path d="M104 40 L96 22 L114 34 M126 32 L128 14 L138 32" stroke={INK} strokeWidth="2" fill="none" />
            <path d="M170 60 q12 -2 18 6 m-18 -6 q10 6 12 14" stroke="#a3311e" strokeWidth="1.8" fill="none" className="dg-tongue" />
          </>
        ),
      };
    case 'skull':
      return {
        shape: (
          <>
            <path d="M30 176 C40 130 70 118 100 118 C130 118 160 130 170 176 Z" />
            <path d="M56 84 C56 46 76 28 100 28 C124 28 144 46 144 84 L144 100 C144 108 138 112 132 112 L132 128 L68 128 L68 112 C62 112 56 108 56 100 Z" />
          </>
        ),
        parts: (
          <>
            <path d="M30 176 C40 130 70 118 100 118 C130 118 160 130 170 176 M100 130 L100 176 M72 136 L62 176 M128 136 L138 176" stroke={INK} strokeWidth="1.6" fill="none" />
            <ellipse cx="82" cy="82" rx="13" ry="15" fill={INK} />
            <ellipse cx="118" cy="82" rx="13" ry="15" fill={INK} />
            {!dead && <><circle cx="82" cy="84" r="4.5" fill={glow} className="dg-eye-glow" /><circle cx="118" cy="84" r="4.5" fill={glow} className="dg-eye-glow" /></>}
            {dead && <path d="M72 72 L92 92 M92 72 L72 92 M108 72 L128 92 M128 72 L108 92" stroke="#a3311e" strokeWidth="3" />}
            <path d="M96 100 L100 92 L104 100 Z" fill={INK} />
            <path d="M74 112 L126 112 M80 112 v14 M90 112 v16 M100 112 v16 M110 112 v16 M120 112 v14" stroke={INK} strokeWidth="1.8" />
            <path d="M70 44 L76 26 L86 38 L100 18 L114 38 L124 26 L130 44" stroke={INK} strokeWidth="2.2" fill="#d9b25a" />
          </>
        ),
      };
    default: // slime: an ooze
      return {
        shape: <path d="M26 160 C18 120 36 76 76 64 C92 40 128 44 138 70 C172 84 184 126 174 160 C164 152 156 170 146 160 C138 172 124 156 114 166 C102 156 90 172 78 160 C66 170 54 154 44 164 C38 158 32 158 26 160 Z" />,
        parts: (
          <>
            <path d="M146 160 C147 170 150 176 146 180 M78 160 C78 168 76 172 79 177" stroke={INK} strokeWidth="1.8" fill="none" />
            <circle cx="64" cy="128" r="5" fill="none" stroke={INK} strokeWidth="1.3" />
            <circle cx="150" cy="122" r="3.5" fill="none" stroke={INK} strokeWidth="1.3" />
            <circle cx="124" cy="140" r="2.5" fill="none" stroke={INK} strokeWidth="1.2" />
            <path d="M80 70 C88 62 98 60 104 62" stroke="#f3ead6" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
            {e(84, 104, 6.5, -8)}{e(118, 98, 7.5, 6)}{e(140, 110, 4)}
            <path d="M80 130 C92 142 116 142 130 128" stroke={INK} strokeWidth="2.6" fill={INK} />
          </>
        ),
      };
  }
}

export default function Foe({ foe, boss, mood = 'idle', size = 220, mini = false }) {
  const id = useId().replace(/:/g, '');
  const hue = foe.hue ?? 120;
  const dead = mood === 'dead';
  const wash = dead ? 'hsl(36 18% 72%)' : `hsl(${hue} 34% 62%)`;
  const glow = `hsl(${hue} 85% 48%)`;
  const b = body(foe.body, { glow, angry: mood === 'angry', dead });
  const horns = (boss || foe.horns) && foe.body !== 'skull';
  return (
    <svg viewBox="0 0 200 186" width={size} height={size * 0.93} className={`dg-foe is-${mood}${mini ? ' is-mini' : ''}${boss ? ' is-boss' : ''}`} aria-hidden="true">
      <defs>
        <pattern id={`${id}-h`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
          <line x1="0" y1="0" x2="0" y2="4" stroke={INK} strokeWidth="1.15" />
        </pattern>
        <pattern id={`${id}-x`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={INK} strokeWidth="0.9" />
        </pattern>
        <linearGradient id={`${id}-sg`} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0.45" stopColor="#000" />
          <stop offset="0.75" stopColor="#fff" />
        </linearGradient>
        <linearGradient id={`${id}-sg2`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0.72" stopColor="#000" />
          <stop offset="0.95" stopColor="#fff" />
        </linearGradient>
        <mask id={`${id}-m`}><rect width="200" height="186" fill={`url(#${id}-sg)`} /></mask>
        <mask id={`${id}-m2`}><rect width="200" height="186" fill={`url(#${id}-sg2)`} /></mask>
        <clipPath id={`${id}-c`}>{b.shape}</clipPath>
        <filter id={`${id}-r`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed={hue % 17} />
          <feDisplacementMap in="SourceGraphic" scale={mini ? 1.6 : 2.6} />
        </filter>
      </defs>
      {!mini && (
        <g opacity="0.55">
          <ellipse cx="100" cy="174" rx="78" ry="9" fill={`url(#${id}-h)`} />
        </g>
      )}
      {boss && !mini && (
        <g className="dg-rays" stroke={INK} strokeWidth="1" opacity="0.35">
          {Array.from({ length: 28 }, (_, k) => {
            const a = (k / 28) * Math.PI * 2;
            return <line key={k} x1={100 + Math.cos(a) * 74} y1={96 + Math.sin(a) * 74} x2={100 + Math.cos(a) * (k % 2 ? 88 : 96)} y2={96 + Math.sin(a) * (k % 2 ? 88 : 96)} />;
          })}
        </g>
      )}
      <g className="dg-foe-body" filter={`url(#${id}-r)`}>
        {horns && (
          <g fill="#efe3c6" stroke={INK} strokeWidth="2.2">
            <path d="M66 52 C50 40 44 18 54 4 C58 22 68 32 80 40 Z" />
            <path d="M134 52 C150 40 156 18 146 4 C142 22 132 32 120 40 Z" />
            <path d="M58 30 l8 4 M54 18 l7 3 M142 30 l-8 4 M146 18 l-7 3" strokeWidth="1.2" />
          </g>
        )}
        <g clipPath={`url(#${id}-c)`}>
          <rect width="200" height="186" fill={wash} />
          <rect width="200" height="186" fill={`url(#${id}-h)`} mask={`url(#${id}-m)`} />
          <rect width="200" height="186" fill={`url(#${id}-x)`} mask={`url(#${id}-m2)`} />
        </g>
        <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinejoin="round">{b.shape}</g>
        {b.parts}
      </g>
    </svg>
  );
}
