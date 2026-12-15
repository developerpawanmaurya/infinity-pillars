import React, { useEffect, useRef, useState } from 'react';

// ── Typewriter (click to finish) ──
export function Typed({ text, speed = 14, className, instant, onDone }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return undefined; }
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setN(Math.min(i, text.length));
      if (i >= text.length) { clearInterval(id); onDone?.(); }
    }, speed);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, instant, speed]);
  return (
    <span className={className} onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="gh-caret">▍</span>}
    </span>
  );
}

// ── VESTA: an intercom grille whose level meter moves when she talks ──
export function Vesta({ size = 56, mood = 'calm' }) {
  return (
    <div className={`gh-vesta gh-vesta--${mood}`} style={{ width: size, height: Math.round(size * 0.78) }} aria-hidden="true">
      <div className="gh-vesta-bars"><i /><i /><i /><i /><i /></div>
    </div>
  );
}

export const Dymo = ({ children, red, tilt, className = '' }) => (
  <span className={`gh-dymo${red ? ' gh-dymo--red' : ''}${tilt ? ' gh-dymo--tilt' : ''} ${className}`}>{children}</span>
);

export const Lamp = ({ state = 'off', title }) => <span className={`gh-lamp${state === 'off' ? '' : ` is-${state}`}`} title={title} aria-hidden={!title} />;

// A screen of amber glass. Content sits above the scanlines.
export const Crt = ({ children, className = '', style }) => (
  <div className={`gh-crt ${className}`} style={style}>{children}</div>
);

// Analog needle gauge, value 0..1.
export function Gauge({ value = 0, danger = false }) {
  const angle = -70 + Math.max(0, Math.min(1, value)) * 140;
  return (
    <div className="gh-gauge" aria-hidden="true">
      <svg viewBox="0 0 116 70">
        <rect x="1" y="1" width="114" height="68" rx="6" fill="#f2eddc" stroke="#6f6855" />
        <path d="M14 62 A44 44 0 0 1 102 62" fill="none" stroke="#2b2820" strokeWidth="1.2" />
        <path d="M14 62 A44 44 0 0 1 30 28" fill="none" stroke="#e3492d" strokeWidth="5" opacity="0.85" />
        <path d="M86 28 A44 44 0 0 1 102 62" fill="none" stroke="#5c8f2f" strokeWidth="5" opacity="0.85" />
        {Array.from({ length: 11 }, (_, i) => {
          const a = ((-70 + i * 14) * Math.PI) / 180;
          const r1 = i % 5 === 0 ? 36 : 39;
          return <line key={i} x1={58 + Math.sin(a) * r1} y1={62 - Math.cos(a) * r1} x2={58 + Math.sin(a) * 44} y2={62 - Math.cos(a) * 44} stroke="#2b2820" strokeWidth={i % 5 === 0 ? 1.6 : 1} />;
        })}
        <text x="58" y="44" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="9" letterSpacing="1.5" fill="#6c6553">{danger ? 'FAULT' : 'OUTPUT'}</text>
        <g className="gh-gauge-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line x1="58" y1="62" x2="58" y2="22" stroke="#b8321d" strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle cx="58" cy="62" r="5" fill="#2b2820" />
      </svg>
    </div>
  );
}

export function Stars({ n = 0, max = 3, size = 14 }) {
  return (
    <span className="gh-stars-row" aria-label={`${n} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i < n ? 'is-on' : ''}>
          <path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7L12 17.5 5.8 21.2l1.6-7L2 9.5l7.1-.6z" />
        </svg>
      ))}
    </span>
  );
}

export function CountUp({ to, dur = 900 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, dur]);
  return <>{v.toLocaleString()}</>;
}

// ── ANSI colour codes → spans ──
const ANSI = { 1: 'b', 2: 'dim', 31: 'red', 32: 'green', 33: 'yellow', 34: 'blue', 35: 'magenta', 36: 'cyan', 37: 'white' };
export function Ansi({ text }) {
  const out = [];
  let cls = [];
  let k = 0;
  const re = /\x1b\[([0-9;]*)([a-zA-Z])/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<span key={k++} className={cls.map((c) => `a-${c}`).join(' ') || undefined}>{text.slice(last, m.index)}</span>);
    if (m[2] === 'm') {
      for (const code of (m[1] || '0').split(';')) {
        if (code === '0' || code === '') cls = [];
        else if (ANSI[code]) cls = [...cls.filter((c) => !(Number(code) >= 30 && ['red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'].includes(c))), ANSI[code]];
      }
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(<span key={k++} className={cls.map((c) => `a-${c}`).join(' ') || undefined}>{text.slice(last)}</span>);
  return <>{out}</>;
}

// Inline `code` and **bold** in lesson text.
export function Rich({ text }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return <>{parts.map((p, i) => (p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))}</>;
}
