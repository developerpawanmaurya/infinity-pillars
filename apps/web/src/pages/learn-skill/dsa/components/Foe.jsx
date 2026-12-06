import React, { useId } from 'react';

// Procedural monsters: one SVG per body type, tinted by hue. Bosses get horns
// and a crown of embers. `mood` is idle | hit | dead | angry.
const Eyes = ({ cx, cy, gap = 18, r = 7, angry, hue, n = 2 }) => {
  const xs = n === 1 ? [cx] : n === 3 ? [cx - gap, cx, cx + gap] : [cx - gap / 2, cx + gap / 2];
  return (
    <g className="dg-eyes">
      {xs.map((x, i) => (
        <g key={i}>
          <ellipse cx={x} cy={cy} rx={r} ry={r * 1.1} fill="#FFF8E7" />
          <circle cx={x + 1} cy={cy + 1} r={r * 0.55} fill={`hsl(${hue} 90% 18%)`} />
          <circle cx={x + 2.5} cy={cy - 1.5} r={r * 0.18} fill="#fff" />
          {angry && <path d={`M${x - r - 2} ${cy - r - 4} L${x + r + 2} ${cy - r + (i % 2 ? -3 : 3)}`} stroke="#140d0a" strokeWidth="3" strokeLinecap="round" />}
        </g>
      ))}
    </g>
  );
};

const Horns = ({ y = 40, spread = 36, hue }) => (
  <g>
    <path d={`M${100 - spread} ${y + 10} q-14 -30 -4 -48 q4 22 18 36 z`} fill={`hsl(${hue} 25% 88%)`} stroke="#1a1210" strokeWidth="2" />
    <path d={`M${100 + spread} ${y + 10} q14 -30 4 -48 q-4 22 -18 36 z`} fill={`hsl(${hue} 25% 88%)`} stroke="#1a1210" strokeWidth="2" />
  </g>
);

function Body({ body, hue, id }) {
  const fill = `url(#${id}-g)`;
  const dark = `hsl(${hue} 60% 16%)`;
  switch (body) {
    case 'ghost':
      return (
        <g>
          <path d="M45 150 V85 a55 55 0 0 1 110 0 V150 l-14 -12 l-13 14 l-14 -14 l-14 14 l-14 -14 l-13 14 l-14 -12 z" fill={fill} stroke={dark} strokeWidth="3" opacity="0.92" />
          <Eyes cx={100} cy={88} gap={34} r={9} hue={hue} />
          <ellipse cx="100" cy="118" rx="10" ry="13" fill={dark} />
        </g>
      );
    case 'golem':
      return (
        <g>
          <rect x="40" y="58" width="120" height="104" rx="14" fill={fill} stroke={dark} strokeWidth="3" />
          <rect x="22" y="80" width="24" height="56" rx="8" fill={fill} stroke={dark} strokeWidth="3" />
          <rect x="154" y="80" width="24" height="56" rx="8" fill={fill} stroke={dark} strokeWidth="3" />
          <path d="M60 70 l18 10 M138 74 l-12 14 M70 140 l22 -8" stroke={dark} strokeWidth="2.5" opacity="0.6" />
          <rect x="62" y="84" width="76" height="26" rx="6" fill={dark} />
          <Eyes cx={100} cy={97} gap={40} r={7} hue={hue} />
          <rect x="78" y="124" width="44" height="10" rx="3" fill={dark} />
        </g>
      );
    case 'eye':
      return (
        <g>
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M100 60 q${-40 + k * 20} -30 ${-48 + k * 24} -44`} stroke={dark} strokeWidth="4" fill="none" className="dg-stalk" style={{ animationDelay: `${k * 0.2}s` }} />
          ))}
          <circle cx="100" cy="105" r="56" fill={fill} stroke={dark} strokeWidth="3" />
          <Eyes cx={100} cy={100} r={22} n={1} hue={hue} />
          <path d="M70 138 q30 16 60 0" stroke={dark} strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bat':
      return (
        <g>
          <path d="M100 95 L20 60 q10 30 0 50 q20 -10 30 6 q10 -16 26 -4 z" fill={dark} stroke={dark} strokeWidth="2" className="dg-wing dg-wing--l" />
          <path d="M100 95 L180 60 q-10 30 0 50 q-20 -10 -30 6 q-10 -16 -26 -4 z" fill={dark} stroke={dark} strokeWidth="2" className="dg-wing dg-wing--r" />
          <ellipse cx="100" cy="105" rx="34" ry="40" fill={fill} stroke={dark} strokeWidth="3" />
          <path d="M76 72 l6 -22 l10 18 z M124 72 l-6 -22 l-10 18 z" fill={fill} stroke={dark} strokeWidth="2" />
          <Eyes cx={100} cy={98} gap={26} r={7} hue={hue} />
          <path d="M90 120 l4 8 l4 -8 M102 120 l4 8 l4 -8" fill="#fff" stroke={dark} strokeWidth="1.5" />
        </g>
      );
    case 'wyrm':
      return (
        <g>
          <path d="M30 160 q20 -40 50 -30 q30 10 40 -20 q8 -26 -6 -44" stroke={fill} strokeWidth="34" fill="none" strokeLinecap="round" />
          <path d="M30 160 q20 -40 50 -30 q30 10 40 -20 q8 -26 -6 -44" stroke={dark} strokeWidth="2" strokeDasharray="6 10" fill="none" />
          <ellipse cx="112" cy="58" rx="42" ry="30" fill={fill} stroke={dark} strokeWidth="3" />
          <path d="M140 66 q18 4 26 -2 q-6 12 -26 14" fill={dark} />
          <Eyes cx={104} cy={50} gap={28} r={7} hue={hue} />
          <path d="M150 74 l6 10 l4 -9" fill="#fff" />
        </g>
      );
    case 'skull':
      return (
        <g>
          <path d="M40 162 q60 -40 120 0" fill={`hsl(${hue} 50% 22%)`} stroke={dark} strokeWidth="3" />
          <path d="M56 96 a44 46 0 1 1 88 0 v18 q0 10 -10 12 v14 h-68 v-14 q-10 -2 -10 -12 z" fill="#EDE4D3" stroke="#2a221c" strokeWidth="3" />
          <ellipse cx="82" cy="98" rx="13" ry="15" fill="#1a1210" />
          <ellipse cx="118" cy="98" rx="13" ry="15" fill="#1a1210" />
          <circle cx="82" cy="100" r="5" fill={`hsl(${hue} 95% 60%)`} className="dg-soul" />
          <circle cx="118" cy="100" r="5" fill={`hsl(${hue} 95% 60%)`} className="dg-soul" />
          <path d="M96 118 l4 -8 l4 8 z" fill="#1a1210" />
          <path d="M78 132 v8 M88 132 v8 M100 132 v8 M112 132 v8 M122 132 v8" stroke="#2a221c" strokeWidth="2.5" />
        </g>
      );
    default: // slime
      return (
        <g>
          <path d="M30 160 q-4 -60 40 -90 q30 -22 60 0 q44 30 40 90 z" fill={fill} stroke={dark} strokeWidth="3" />
          <ellipse cx="80" cy="88" rx="14" ry="8" fill="#fff" opacity="0.35" />
          <Eyes cx={100} cy={112} gap={36} r={9} hue={hue} />
          <path d="M84 138 q16 10 32 0" stroke={dark} strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="58" cy="150" r="4" fill="#fff" opacity="0.3" />
        </g>
      );
  }
}

export default function Foe({ foe, boss, mood = 'idle', size = 220, mini = false }) {
  const id = useId().replace(/:/g, '');
  const hue = foe.hue ?? 120;
  return (
    <svg viewBox="0 0 200 180" width={size} height={size * 0.9} className={`dg-foe is-${mood}${mini ? ' is-mini' : ''}${boss ? ' is-boss' : ''}`} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-g`} cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor={`hsl(${hue} 80% 68%)`} />
          <stop offset="60%" stopColor={`hsl(${hue} 62% 42%)`} />
          <stop offset="100%" stopColor={`hsl(${hue} 60% 24%)`} />
        </radialGradient>
        <radialGradient id={`${id}-aura`} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor={`hsl(${hue} 90% 60% / 0.45)`} />
          <stop offset="100%" stopColor={`hsl(${hue} 90% 60% / 0)`} />
        </radialGradient>
      </defs>
      {!mini && <ellipse cx="100" cy="166" rx="70" ry="10" fill="#000" opacity="0.45" />}
      {boss && !mini && <circle cx="100" cy="100" r="96" fill={`url(#${id}-aura)`} className="dg-aura" />}
      <g className="dg-foe-body">
        {(boss || foe.horns) && <g transform={foe.body === 'wyrm' ? 'translate(8 -4)' : undefined}><Horns hue={hue} y={foe.body === 'wyrm' ? 34 : 46} spread={foe.body === 'wyrm' ? 22 : 34} /></g>}
        <Body body={foe.body} hue={hue} id={id} />
      </g>
    </svg>
  );
}
