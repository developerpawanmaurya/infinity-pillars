import React from 'react';

// Byte Street's printed look: every drawing is flat spot colour plus an ink
// line, like a risograph street poster. Shops get their ink from RISO, not
// from the neon colours their websites use.
export const INK = '#1d1a2b';
export const PAPER = '#f4ecdc';
export const RISO = {
  s1: '#ff6c2f', // orange
  s2: '#ff48b0', // fluorescent pink
  s3: '#00a95c', // green
  s4: '#f15060', // bright red
  s5: '#ffb511', // sunflower
  s6: '#9d7ad2', // violet
  s7: '#0078bf', // blue
  s8: '#00838a', // teal
  s9: '#3255a4', // medium blue
  s10: '#e45d50', // tomato
};
export const inkOf = (shop) => RISO[shop.id] || '#ff48b0';

const st = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Shared halftone pattern for shading. Rendered once per SVG with a unique id.
function Defs({ id, color }) {
  return (
    <defs>
      <pattern id={`${id}-dots`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <circle cx="3" cy="3" r="1.4" fill={INK} opacity="0.55" />
      </pattern>
      <pattern id={`${id}-tone`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
        <circle cx="2.5" cy="2.5" r="1.6" fill={color} />
      </pattern>
      <pattern id={`${id}-static`} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="#2b2740" />
        <rect x="0" y="1" width="5" height="1.6" fill="#ff48b0" />
        <rect x="3" y="5" width="5" height="1.6" fill="#00a9b5" />
      </pattern>
      <pattern id={`${id}-shutter`} width="10" height="7" patternUnits="userSpaceOnUse">
        <rect width="10" height="7" fill="#cfc6b4" />
        <rect y="5" width="10" height="2" fill="#a89f8d" />
      </pattern>
    </defs>
  );
}

// Each shop's roofline: what makes it recognisable from across the street.
const ROOFS = {
  s1: (c) => ( // coffee cart: a giant steaming cup on the roof
    <g>
      <path d="M78 58 q-4 -14 4 -22 q8 -8 2 -20" fill="none" {...st} strokeWidth="2.5" className="bs-steam" />
      <path d="M98 54 q-4 -12 4 -20 q8 -8 2 -18" fill="none" {...st} strokeWidth="2.5" className="bs-steam bs-steam--2" />
      <path d="M62 60 h66 l-8 34 h-50 z" fill={PAPER} {...st} />
      <path d="M126 66 q16 0 14 12 q-2 10 -16 8" fill="none" {...st} />
      <rect x="66" y="70" width="58" height="10" fill={c} />
    </g>
  ),
  s2: (c) => ( // bakery: a cupcake with a cherry
    <g>
      <path d="M70 92 l6 -26 h48 l6 26 z" fill={c} {...st} />
      <path d="M66 66 q-4 -22 18 -24 q8 -18 26 -8 q22 -4 22 18 q6 10 -4 14 z" fill={PAPER} {...st} />
      <circle cx="100" cy="30" r="7" fill="#f15060" {...st} />
      <path d="M100 23 q4 -10 12 -12" fill="none" {...st} strokeWidth="2" />
      <path d="M82 72 v14 M100 72 v14 M118 72 v14" {...st} strokeWidth="2" />
    </g>
  ),
  s3: (c) => ( // arcade: a lightning-bolt marquee
    <g>
      <path d="M30 94 l20 -44 h100 l20 44 z" fill={INK} {...st} />
      <path d="M92 40 l-16 30 h18 l-10 26 l30 -36 h-18 l12 -20 z" fill={c} {...st} />
      {[46, 62, 138, 154].map((x, i) => <circle key={x} cx={x} cy={84 - (i % 2) * 10} r="3" fill="#ffe800" className="bs-blink" style={{ animationDelay: `${i * 0.25}s` }} />)}
    </g>
  ),
  s4: (c) => ( // noodle bar: curved roof and lanterns
    <g>
      <path d="M20 96 q40 -10 80 -44 q40 34 80 44 z" fill={c} {...st} />
      <path d="M44 88 q56 -8 112 0" fill="none" {...st} strokeWidth="2" />
      {[56, 100, 144].map((x, i) => (
        <g key={x} className="bs-sway" style={{ transformOrigin: `${x}px 96px`, animationDelay: `${i * 0.4}s` }}>
          <path d={`M${x} 96 v8`} {...st} strokeWidth="2" />
          <rect x={x - 8} y="104" width="16" height="20" rx="7" fill="#ffb511" {...st} strokeWidth="2.5" />
        </g>
      ))}
    </g>
  ),
  s5: (c) => ( // cinema: tall marquee with a star
    <g>
      <path d="M100 6 l7 14 l15 2 l-11 10 l3 15 l-14 -8 l-14 8 l3 -15 l-11 -10 l15 -2 z" fill={c} {...st} />
      <rect x="40" y="52" width="120" height="44" fill={INK} {...st} />
      <text x="100" y="82" textAnchor="middle" fontFamily="'Bricolage Grotesque', sans-serif" fontWeight="800" fontSize="16" fill={c} letterSpacing="1.5">STARLIGHT</text>
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={46 + i * 13.5} cy="58" r="2.6" fill="#ffe800" className="bs-blink" style={{ animationDelay: `${i * 0.12}s` }} />)}
    </g>
  ),
  s6: (c) => ( // florist: glass greenhouse dome with plants
    <g>
      <path d="M30 96 q0 -66 70 -66 q70 0 70 66 z" fill="#cfe9d9" {...st} />
      <path d="M100 30 v66 M64 40 q-14 22 -14 56 M136 40 q14 22 14 56" fill="none" {...st} strokeWidth="2" />
      {[60, 92, 126].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 92 q-6 -18 2 -30 M${x} 92 q8 -14 14 -18`} fill="none" stroke="#00a95c" strokeWidth="3" strokeLinecap="round" />
          <circle cx={x + 2} cy="60" r="6" fill={c} {...st} strokeWidth="2" />
          <circle cx={x + 16} cy="72" r={4 + (i % 2)} fill="#ff48b0" {...st} strokeWidth="2" />
        </g>
      ))}
    </g>
  ),
  s7: (c) => ( // record shop: a spinning record on the roof
    <g>
      <g className="bs-spin-slow" style={{ transformOrigin: '100px 52px' }}>
        <circle cx="100" cy="52" r="44" fill={INK} {...st} />
        <circle cx="100" cy="52" r="32" fill="none" stroke="#4a4560" strokeWidth="1.5" />
        <circle cx="100" cy="52" r="24" fill="none" stroke="#4a4560" strokeWidth="1.5" />
        <circle cx="100" cy="52" r="14" fill={c} />
        <path d="M100 38 a14 14 0 0 1 14 14" fill="none" stroke={PAPER} strokeWidth="3" />
        <circle cx="100" cy="52" r="3" fill={PAPER} />
      </g>
    </g>
  ),
  s8: (c) => ( // cloud kitchen: chimney puffing clouds
    <g>
      <rect x="128" y="40" width="22" height="56" fill={c} {...st} />
      <g className="bs-puff"><path d="M120 34 q-12 -2 -10 -12 q2 -10 14 -8 q4 -12 18 -8 q12 -4 16 8 q12 2 8 12 q-2 8 -12 8 z" fill={PAPER} {...st} strokeWidth="2.5" /></g>
      <path d="M24 96 l76 -40 l76 40 z" fill={PAPER} {...st} />
      <path d="M60 86 l40 -20 l40 20" fill="none" {...st} strokeWidth="2" />
    </g>
  ),
  s9: (c) => ( // bank: a classical pediment
    <g>
      <path d="M18 96 l82 -52 l82 52 z" fill={PAPER} {...st} />
      <circle cx="100" cy="76" r="11" fill={c} {...st} />
      <text x="100" y="81" textAnchor="middle" fontFamily="'Bricolage Grotesque', sans-serif" fontWeight="800" fontSize="13" fill={PAPER}>$</text>
    </g>
  ),
  s10: (c) => ( // signal tower: lattice mast with radio waves
    <g>
      <path d="M100 0 l-26 96 M100 0 l26 96 M88 44 h24 M82 68 h36 M78 86 h44 M100 0 v96" fill="none" {...st} />
      <path d="M84 44 l32 24 M116 44 l-32 24 M80 68 l40 18 M120 68 l-40 18" fill="none" {...st} strokeWidth="1.8" />
      <circle cx="100" cy="6" r="6" fill={c} {...st} />
      <g className="bs-waves" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round">
        <path d="M118 -6 q10 12 0 24" /><path d="M128 -14 q18 20 0 40" /><path d="M82 -6 q-10 12 0 24" /><path d="M72 -14 q-18 20 0 40" />
      </g>
    </g>
  ),
};

// Window content for a reopened shop: something the shop sells.
const WARES = { s1: '☕', s2: '🧁', s3: '👾', s4: '🍜', s5: '🎬', s6: '🌸', s7: '💿', s8: '🥡', s9: '🪙', s10: '📻' };

// One illustrated storefront. state: locked | broken | fixed
export function Facade({ shop, state = 'broken', solved = 0, uid, bugs = true }) {
  const c = inkOf(shop);
  const id = `f-${uid || shop.id}`;
  const roof = ROOFS[shop.id] || ROOFS.s1;
  const signTilt = state === 'broken' ? -6 : 0;
  return (
    <svg className={`bs-facade is-${state}`} viewBox="0 -24 200 300" aria-hidden="true">
      <Defs id={id} color={c} />
      {/* halftone shadow cast to the right, slightly off register */}
      <rect x="32" y="102" width="152" height="152" fill={`url(#${id}-dots)`} />
      {roof(c)}
      {/* body */}
      <rect x="24" y="96" width="152" height="152" fill={PAPER} {...st} />
      <rect x="24" y="96" width="152" height="152" fill={`url(#${id}-tone)`} opacity="0.35" />
      {/* sign board */}
      <g transform={`rotate(${signTilt} 100 112)`}>
        <rect x="34" y="100" width="132" height="26" fill={state === 'locked' ? '#cfc6b4' : c} {...st} />
        <text x="100" y="119" textAnchor="middle" fontFamily="'Bricolage Grotesque', sans-serif" fontWeight="800" fontSize={shop.name.length > 14 ? 11 : 13} fill={state === 'locked' ? '#8d8576' : INK} letterSpacing="0.5">{shop.name.toUpperCase()}</text>
      </g>
      {/* awning */}
      <g>
        <path d="M24 132 h152 l-8 22 h-136 z" fill={state === 'locked' ? '#d8d0bf' : PAPER} {...st} />
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M${24 + i * 25.3} 132 h12.6 l-1.4 22 h-12 z`} fill={state === 'locked' ? '#bfb6a4' : c} />
        ))}
        <path d="M32 154 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0 q8 8 17 0" fill="none" {...st} strokeWidth="2.5" />
        <path d="M24 132 h152 l-8 22 h-136 z" fill="none" {...st} />
      </g>
      {/* shop window */}
      <rect x="38" y="168" width="76" height="62" fill={state === 'fixed' ? '#fff3c4' : state === 'broken' ? `url(#${id}-static)` : '#cfc6b4'} {...st} />
      {state === 'fixed' && (
        <g>
          <circle cx="76" cy="199" r="22" fill="#ffe800" opacity="0.55" className="bs-glow" />
          <text x="76" y="210" textAnchor="middle" fontSize="28">{WARES[shop.id]}</text>
        </g>
      )}
      {state === 'broken' && <g className="bs-static-tear"><rect x="38" y="186" width="76" height="6" fill="#ff48b0" opacity="0.85" /><rect x="44" y="206" width="60" height="4" fill="#00a9b5" /></g>}
      <path d="M76 168 v62" {...st} strokeWidth="2" />
      {/* door */}
      <rect x="126" y="168" width="38" height="80" fill={state === 'fixed' ? c : '#e8dfcc'} {...st} />
      <circle cx="156" cy="210" r="3" fill={INK} />
      {state === 'fixed' && (
        <g className="bs-open-sign">
          <path d="M136 172 l9 -8 l9 8" fill="none" {...st} strokeWidth="1.6" />
          <rect x="130" y="174" width="30" height="13" rx="2" fill={PAPER} {...st} strokeWidth="2" />
          <text x="145" y="184" textAnchor="middle" fontFamily="'Space Mono', monospace" fontWeight="700" fontSize="8" fill={INK}>OPEN</text>
        </g>
      )}
      {/* caution tape on a broken shop */}
      {state === 'broken' && (
        <g>
          <g transform="rotate(-14 100 205)">
            <rect x="10" y="196" width="180" height="14" fill="#ffe800" {...st} strokeWidth="2.2" />
            {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${18 + i * 20} 196 l10 14 h6 l-10 -14 z`} fill={INK} />)}
          </g>
          {bugs && <GlitchBugMini x={56} y={174} delay={0} />}
          {bugs && solved < 4 && <GlitchBugMini x={142} y={226} delay={0.7} flip />}
        </g>
      )}
      {/* rolled shutter on a locked shop */}
      {state === 'locked' && (
        <g>
          <rect x="34" y="160" width="134" height="88" fill={`url(#${id}-shutter)`} {...st} />
          <rect x="88" y="214" width="26" height="22" rx="4" fill="#a89f8d" {...st} strokeWidth="2.5" />
          <path d="M94 214 v-7 a7 7 0 0 1 14 0 v7" fill="none" {...st} strokeWidth="2.5" />
        </g>
      )}
      {/* repair pips on the step */}
      <rect x="14" y="248" width="172" height="10" fill={INK} />
      {Array.from({ length: 5 }, (_, i) => (
        <circle key={i} cx={78 + i * 11} cy="253" r="3" fill={i < solved ? c : '#4a4560'} />
      ))}
    </svg>
  );
}

// A small pixel critter for storefronts and the street.
function GlitchBugMini({ x, y, delay = 0, flip }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -0.5 : 0.5} 0.5)`}>
      <g className="bs-crawl" style={{ animationDelay: `${delay}s` }}>
        <BugShape />
      </g>
    </g>
  );
}

// The Glitch, drawn as a chunky pixel beetle. 32x28 units, centred on 0.
export function BugShape({ mood = 'idle', color = '#ff48b0' }) {
  const eye = mood === 'angry' ? '#ffe800' : PAPER;
  return (
    <g>
      <g className="bs-legs" stroke={INK} strokeWidth="3" strokeLinecap="square">
        <path d="M-12 -2 h-6 v-4 M-12 5 h-7 M-12 11 h-6 v4 M12 -2 h6 v-4 M12 5 h7 M12 11 h6 v4" fill="none" />
      </g>
      <path d="M-6 -15 v-5 h-3 M6 -15 v-5 h3" stroke={INK} strokeWidth="3" fill="none" />
      <rect x="-13" y="-14" width="26" height="28" rx="6" fill={color} stroke={INK} strokeWidth="3" />
      <rect x="-13" y="-14" width="26" height="9" rx="4" fill={INK} />
      <path d="M0 -5 v19" stroke={INK} strokeWidth="2.5" />
      <rect x="-9" y="-12" width="5" height="5" fill={eye} />
      <rect x="4" y="-12" width="5" height="5" fill={eye} />
      {mood === 'angry' && <path d="M-10 -15 l6 3 M10 -15 l-6 3" stroke="#ffe800" strokeWidth="2" />}
      <rect x="-9" y="1" width="4" height="4" fill={INK} opacity="0.5" />
      <rect x="5" y="6" width="4" height="4" fill={INK} opacity="0.5" />
    </g>
  );
}

export function GlitchBug({ size = 44, mood = 'idle', color }) {
  return (
    <svg className={`bs-bug-svg is-${mood}`} width={size} height={size} viewBox="-24 -24 48 48" aria-hidden="true">
      <g className="bs-bug-body"><BugShape mood={mood} color={color} /></g>
    </svg>
  );
}

// An ink splat left where a bug got squashed.
export function Splat({ color = '#ff48b0', size = 70 }) {
  return (
    <svg width={size} height={size} viewBox="-40 -40 80 80" aria-hidden="true" className="bs-splat-svg">
      <path d="M0 -22 q8 -14 12 2 q16 -8 10 8 q16 6 0 12 q8 14 -8 10 q-4 16 -14 2 q-14 8 -10 -8 q-16 -4 -2 -12 q-8 -14 12 -14z" fill={color} />
      <circle cx="28" cy="-20" r="4" fill={color} />
      <circle cx="-30" cy="16" r="3" fill={color} />
      <circle cx="18" cy="28" r="2.5" fill={color} />
      <path d="M-6 -4 l4 4 m0 -4 l-4 4 M6 -4 l4 4 m0 -4 l-4 4" stroke={INK} strokeWidth="2.2" />
    </svg>
  );
}

// Patch the repair drone, redrawn as a print: paper body, ink line, one spot colour.
export function Patch({ size = 60, mood = 'calm' }) {
  const eye = mood === 'happy' ? '#00a95c' : mood === 'worried' ? '#f15060' : INK;
  return (
    <svg className={`bs-patch bs-patch--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g className="bs-patch-rotor">
        <rect x="8" y="5" width="48" height="4" rx="2" fill={INK} />
      </g>
      <rect x="30" y="8" width="4" height="8" fill={INK} />
      <rect x="15" y="18" width="40" height="30" rx="13" fill="#ffb511" opacity="0.9" />
      <rect x="11" y="15" width="40" height="30" rx="13" fill={PAPER} stroke={INK} strokeWidth="3" />
      <rect x="17" y="21" width="28" height="15" rx="7" fill="#fff" stroke={INK} strokeWidth="2.2" />
      {mood === 'happy' ? (
        <g stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round"><path d="M21 31 q4 -5 8 0" /><path d="M33 31 q4 -5 8 0" /></g>
      ) : (
        <g fill={eye} className="bs-patch-eyes"><rect x="22" y="25" width="5" height="7" rx="1.5" /><rect x="35" y="25" width="5" height="7" rx="1.5" /></g>
      )}
      {mood === 'worried' && <path d="M21 23 l7 2 M41 23 l-7 2" stroke={eye} strokeWidth="2.4" />}
      <path d="M20 45 l-5 9 M42 45 l5 9" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M12 54 h7 M43 56 l6 -4" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <circle cx="49" cy="20" r="3" fill="#ff48b0" />
    </svg>
  );
}

// Owner portraits: a stamped circle with the shop's emoji, inked in its colour.
export function OwnerStamp({ shop, size = 64 }) {
  const c = inkOf(shop);
  return (
    <div className="bs-stamp" style={{ '--sc': c, width: size, height: size }} aria-hidden="true">
      <span style={{ fontSize: size * 0.46 }}>{shop.emoji}</span>
    </div>
  );
}
