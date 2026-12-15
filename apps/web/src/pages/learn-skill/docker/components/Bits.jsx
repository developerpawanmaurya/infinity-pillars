import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// ── Palette shared by every illustration (ligne-claire port poster) ──
export const INK = '#1B2430';
export const PAPER = '#FBF4E6';
export const C = {
  red: '#D64532', mustard: '#E8A93A', blue: '#2F5D8A', green: '#3F7F5F', rust: '#B5552B', lilac: '#7A6AA8',
  teal: '#2B6F77', sea: '#2E7480', seaDeep: '#1F4F5A', foam: '#E9F1EC', sky: '#F6E7C8', dusk: '#F2C894', steel: '#5B6B78', concrete: '#C9BFAE',
};

// Daylight backdrop: paper grain and slowly drifting clouds, drawn once in CSS.
export function Sky({ on = true }) {
  return (
    <div className={`hb-sky${on ? '' : ' is-still'}`} aria-hidden="true">
      <span className="hb-sun" />
      <svg className="hb-cloud hb-cloud--a" viewBox="0 0 200 60"><path d="M20 50 q-18 0 -14 -16 q4 -14 22 -10 q6 -20 30 -16 q14 -16 36 -2 q22 -6 28 14 q22 0 20 18 q-2 12 -16 12z" /></svg>
      <svg className="hb-cloud hb-cloud--b" viewBox="0 0 200 60"><path d="M20 50 q-18 0 -14 -16 q4 -14 22 -10 q6 -20 30 -16 q14 -16 36 -2 q22 -6 28 14 q22 0 20 18 q-2 12 -16 12z" /></svg>
      <svg className="hb-cloud hb-cloud--c" viewBox="0 0 200 60"><path d="M20 50 q-18 0 -14 -16 q4 -14 22 -10 q6 -20 30 -16 q14 -16 36 -2 q22 -6 28 14 q22 0 20 18 q-2 12 -16 12z" /></svg>
    </div>
  );
}

export function Typed({ text, speed = 14, instant }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return undefined; }
    setN(0);
    let i = 0;
    const id = setInterval(() => { i += 2; setN(Math.min(i, text.length)); if (i >= text.length) clearInterval(id); }, speed);
    return () => clearInterval(id);
  }, [text, instant, speed]);
  return <span onClick={() => setN(text.length)}>{text.slice(0, n)}{n < text.length && <span className="hb-caret">▍</span>}</span>;
}

// Captain Ines Varga: weathered harbour captain, ink-and-flat-colour portrait.
export function Captain({ size = 48, who = 'captain' }) {
  const coat = who === 'pilot' ? C.green : who === 'quarter' ? C.rust : C.blue;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="hb-captain">
      <rect x="1.5" y="1.5" width="61" height="61" rx="6" fill={C.dusk} stroke={INK} strokeWidth="3" />
      <path d="M8 63 q2 -16 24 -18 q22 2 24 18z" fill={coat} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M26 46 l6 8 l6 -8" fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M20 30 q0 -12 12 -12 q12 0 12 12 v4 q0 11 -12 11 q-12 0 -12 -11z" fill="#E7B58C" stroke={INK} strokeWidth="2.5" />
      <path d="M17 36 q-2 -14 4 -18 l-1 14z M47 36 q2 -14 -4 -18 l1 14z" fill="#C9C3B6" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 22 q18 -18 36 0 v3 h-36z" fill={PAPER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M12 25 h40 l-3 5 h-34z" fill={INK} />
      <circle cx="32" cy="17" r="3.2" fill={C.mustard} stroke={INK} strokeWidth="1.5" />
      <path d="M25 33 h4 M35 33 h4" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M28 40 q4 2.5 8 0" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M24 38 q-1 3 1 4" stroke="#C88D68" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

// International Code of Signals flags, drawn from their real patterns.
const FLAG = {
  A: [['r', 0, 0, 0.5, 1, '#fff'], ['p', 'M0.5 0 H1 L0.78 0.5 L1 1 H0.5z', C.blue]],
  B: [['p', 'M0 0 H1 L0.78 0.5 L1 1 H0z', C.red]],
  C: [['r', 0, 0, 1, 0.2, C.blue], ['r', 0, 0.2, 1, 0.2, '#fff'], ['r', 0, 0.4, 1, 0.2, C.red], ['r', 0, 0.6, 1, 0.2, '#fff'], ['r', 0, 0.8, 1, 0.2, C.blue]],
  D: [['r', 0, 0, 1, 1, C.mustard], ['r', 0, 0.25, 1, 0.5, C.blue]],
  E: [['r', 0, 0, 1, 0.5, C.blue], ['r', 0, 0.5, 1, 0.5, C.red]],
  F: [['r', 0, 0, 1, 1, '#fff'], ['p', 'M0.5 0.04 L0.96 0.5 L0.5 0.96 L0.04 0.5z', C.red]],
  G: [0, 1, 2, 3, 4, 5].map((i) => ['r', i / 6, 0, 1 / 6, 1, i % 2 ? C.blue : C.mustard]),
  H: [['r', 0, 0, 0.5, 1, '#fff'], ['r', 0.5, 0, 0.5, 1, C.red]],
  I: [['r', 0, 0, 1, 1, C.mustard], ['c', 0.5, 0.5, 0.22, INK]],
  J: [['r', 0, 0, 1, 1, C.blue], ['r', 0, 0.33, 1, 0.34, '#fff']],
  K: [['r', 0, 0, 0.5, 1, C.mustard], ['r', 0.5, 0, 0.5, 1, C.blue]],
  N: [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((y) => ['r', x / 4, y / 4, 0.25, 0.25, (x + y) % 2 ? '#fff' : C.blue])),
  P: [['r', 0, 0, 1, 1, C.blue], ['r', 0.3, 0.3, 0.4, 0.4, '#fff']],
  R: [['r', 0, 0, 1, 1, C.red], ['r', 0.42, 0, 0.16, 1, C.mustard], ['r', 0, 0.42, 1, 0.16, C.mustard]],
  T: [['r', 0, 0, 0.34, 1, C.red], ['r', 0.34, 0, 0.33, 1, '#fff'], ['r', 0.67, 0, 0.33, 1, C.blue]],
  U: [['r', 0, 0, 0.5, 0.5, C.red], ['r', 0.5, 0, 0.5, 0.5, '#fff'], ['r', 0, 0.5, 0.5, 0.5, '#fff'], ['r', 0.5, 0.5, 0.5, 0.5, C.red]],
  X: [['r', 0, 0, 1, 1, '#fff'], ['r', 0.42, 0, 0.16, 1, C.blue], ['r', 0, 0.42, 1, 0.16, C.blue]],
  Y: [['r', 0, 0, 1, 1, C.mustard], ...[0, 1, 2, 3, 4].map((i) => ['p', `M${-0.2 + i * 0.4} 1 L${0.2 + i * 0.4} 0 H${0.4 + i * 0.4} L${i * 0.4} 1z`, C.red])],
};
export const PIER_FLAGS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const OBJ_FLAGS = ['K', 'D', 'T', 'U', 'X', 'J', 'N', 'P'];

export function FlagShape({ letter, x = 0, y = 0, w = 30, h = 20, outline = true }) {
  const parts = FLAG[letter] || FLAG.P;
  const id = `hbf-${letter}`;
  return (
    <g transform={`translate(${x} ${y}) scale(${w} ${h})`}>
      <clipPath id={id}><path d={letter === 'A' || letter === 'B' ? 'M0 0 H1 L0.78 0.5 L1 1 H0z' : 'M0 0 H1 V1 H0z'} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {parts.map((p, i) => {
          // eslint-disable-next-line react/no-array-index-key
          if (p[0] === 'r') return <rect key={i} x={p[1]} y={p[2]} width={p[3] + 0.002} height={p[4] + 0.002} fill={p[5]} />;
          // eslint-disable-next-line react/no-array-index-key
          if (p[0] === 'c') return <circle key={i} cx={p[1]} cy={p[2]} r={p[3]} fill={p[4]} />;
          // eslint-disable-next-line react/no-array-index-key
          return <path key={i} d={p[1]} fill={p[2]} />;
        })}
      </g>
      {outline && <path d={letter === 'A' || letter === 'B' ? 'M0 0 H1 L0.78 0.5 L1 1 H0z' : 'M0 0 H1 V1 H0z'} fill="none" stroke={INK} strokeWidth={2 / Math.max(w, h) * 1.4} vectorEffect="non-scaling-stroke" />}
    </g>
  );
}

export function Flag({ letter, size = 26, className = '' }) {
  return (
    <svg className={`hb-flag ${className}`} width={size * 1.4} height={size} viewBox="-2 -2 46 34" aria-hidden="true">
      <FlagShape letter={letter} w={42} h={30} />
    </svg>
  );
}

export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="hb-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.span key={i} className={i < n ? 'is-on' : ''} style={{ fontSize: size }} initial={animate ? { scale: 0, rotate: -90 } : false} animate={animate ? { scale: 1, rotate: 0 } : undefined} transition={{ delay: 0.5 + i * 0.25, type: 'spring', stiffness: 300, damping: 14 }}>★</motion.span>
      ))}
    </span>
  );
}

export function CountUp({ to, duration = 1100, delay = 0 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / duration)); setV(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, delay]);
  return <>{v.toLocaleString()}</>;
}

// A side-on 20ft shipping container: corrugated body, door bars, stencil text.
export function Box({ x = 0, y = 0, w = 120, h = 54, color = C.red, label, sub, lamp, dim, doorsOpen }) {
  const ribs = Math.max(4, Math.round(w / 11));
  return (
    <g transform={`translate(${x} ${y})`} opacity={dim ? 0.55 : 1}>
      <rect x="0" y="0" width={w} height={h} fill={color} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      {Array.from({ length: ribs - 1 }, (_, i) => <line key={i} x1={((i + 1) * w) / ribs} y1="5" x2={((i + 1) * w) / ribs} y2={h - 5} stroke={INK} strokeOpacity="0.28" strokeWidth="1.5" />)}
      <rect x="0" y="0" width={w} height="5" fill={INK} fillOpacity="0.22" />
      <rect x="0" y={h - 5} width={w} height="5" fill={INK} fillOpacity="0.22" />
      {doorsOpen ? <rect x={w - 22} y="3" width="20" height={h - 6} fill={INK} fillOpacity="0.75" /> : (
        <g>
          <line x1={w - 16} y1="6" x2={w - 16} y2={h - 6} stroke={INK} strokeWidth="2" />
          <line x1={w - 8} y1="6" x2={w - 8} y2={h - 6} stroke={INK} strokeWidth="2" />
        </g>
      )}
      {label && <text x="8" y={h / 2 + (sub ? -1 : 6)} className="hb-box-label" style={{ fontSize: Math.min(18, Math.max(9, (w - 36) / (Math.max(4, label.length) * 0.66))) }}>{label}</text>}
      {sub && <text x="8" y={h / 2 + 15} className="hb-box-sub">{sub}</text>}
      {lamp && <circle cx={w - 30} cy="-4" r="5" fill={lamp} stroke={INK} strokeWidth="2" className={lamp === C.mustard ? 'hb-blink' : ''} />}
    </g>
  );
}
