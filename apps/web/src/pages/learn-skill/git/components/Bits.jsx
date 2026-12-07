import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// ── A line bullet: the round route sign every transit line wears ──
export function LineBullet({ n, color, size = 34, ring = false, dim = false }) {
  return (
    <span className={`tm-bullet${ring ? ' is-ring' : ''}${dim ? ' is-dim' : ''}`} style={{ '--b': color, width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">{n}</span>
  );
}

// ── ECHO, the Bureau's dispatcher: a station clock that has opinions ──
export function Echo({ size = 56, mood = 'calm' }) {
  const c = mood === 'alarm' ? '#DB3026' : mood === 'happy' ? '#178A4C' : '#16171B';
  return (
    <svg className={`tm-echo tm-echo--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#FBF8F1" stroke="#16171B" strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r1 = i % 3 === 0 ? 19 : 22;
        return <line key={i} x1={32 + Math.sin(a) * r1} y1={32 - Math.cos(a) * r1} x2={32 + Math.sin(a) * 25} y2={32 - Math.cos(a) * 25} stroke="#16171B" strokeWidth={i % 3 === 0 ? 3 : 1.6} />;
      })}
      <g className="tm-echo-hour"><line x1="32" y1="32" x2="32" y2="19" stroke={c} strokeWidth="4" strokeLinecap="round" /></g>
      <g className="tm-echo-min"><line x1="32" y1="32" x2="44" y2="32" stroke={c} strokeWidth="2.6" strokeLinecap="round" /></g>
      <circle cx="32" cy="32" r="3.4" fill={mood === 'alarm' ? '#DB3026' : '#DB3026'} />
    </svg>
  );
}

// ── Typewriter text (click to finish) ──
export function Typed({ text, speed = 14, instant }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) { setN(text.length); return undefined; }
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setN(Math.min(i, text.length));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, instant, speed]);
  return (
    <span onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="tm-caret">▍</span>}
    </span>
  );
}

// ── Stars are holes punched in a ticket ──
export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="tm-holes" aria-label={`${n} of ${of} stars`} style={{ '--h': `${size}px` }}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < n ? 'is-on' : ''}>
          <motion.svg
            viewBox="0 0 20 20"
            width={size}
            height={size}
            initial={animate && i < n ? { scale: 2.4, opacity: 0, rotate: -40 } : false}
            animate={animate && i < n ? { scale: 1, opacity: 1, rotate: 0 } : undefined}
            transition={{ delay: 0.7 + i * 0.32, type: 'spring', stiffness: 420, damping: 18 }}
          >
            <path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.6l-5.1 2.9L6 11.8 1.7 7.8l5.8-.7z" />
          </motion.svg>
        </span>
      ))}
    </span>
  );
}

export function CountUp({ to, duration = 1100, delay = 0 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / duration));
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, delay]);
  return <>{v.toLocaleString()}</>;
}

// Inline `code` in lesson text.
export function Rich({ text }) {
  const parts = String(text).split(/(`[^`]+`)/g);
  return <>{parts.map((p, i) => (p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
}
