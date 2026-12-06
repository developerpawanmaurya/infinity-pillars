import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';

// ── Patch, the little repair drone who guides you ──
export function Patch({ size = 60, mood = 'calm' }) {
  const eye = mood === 'happy' ? '#7CFF4F' : mood === 'worried' ? '#FF5C7A' : '#7DF9FF';
  return (
    <svg className={`bs-patch bs-patch--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g className="bs-patch-rotor">
        <rect x="10" y="6" width="44" height="3" rx="1.5" fill="#8d92c4" />
        <rect x="30" y="8" width="4" height="7" fill="#5a5f99" />
      </g>
      <rect x="12" y="15" width="40" height="30" rx="12" fill="#1c1f3f" stroke="#7DF9FF" strokeWidth="2" />
      <rect x="18" y="21" width="28" height="15" rx="7" fill="#0a0c1e" />
      {mood === 'happy' ? (
        <g stroke={eye} strokeWidth="2.6" fill="none" strokeLinecap="round"><path d="M22 30 q4 -5 8 0" /><path d="M34 30 q4 -5 8 0" /></g>
      ) : (
        <g fill={eye} className="bs-patch-eyes"><rect x="23" y="25" width="6" height="7" rx="2" /><rect x="35" y="25" width="6" height="7" rx="2" /></g>
      )}
      {mood === 'worried' && <path d="M22 23 l7 2 M42 23 l-7 2" stroke={eye} strokeWidth="2" />}
      <path d="M20 45 l-4 8 M44 45 l4 8" stroke="#8d92c4" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="14" cy="55" r="3" fill="#FFE14F" />
      <path d="M48 53 l6 -3 l-2 6 z" fill="#FF4FD8" />
    </svg>
  );
}

export function Typed({ text, speed = 14, className, instant }) {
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
    <span className={className} onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="bs-caret">▍</span>}
    </span>
  );
}

export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="bs-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.span
          key={i}
          className={i < n ? 'is-on' : ''}
          style={{ fontSize: size }}
          initial={animate ? { scale: 0, rotate: -90 } : false}
          animate={animate ? { scale: 1, rotate: 0 } : undefined}
          transition={{ delay: 0.5 + i * 0.25, type: 'spring', stiffness: 300, damping: 14 }}
        >
          ★
        </motion.span>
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

// ── The city behind everything: skyline silhouettes and drifting rain ──
export function Skyline({ on = true }) {
  return (
    <div className={`bs-sky${on ? '' : ' is-still'}`} aria-hidden="true">
      <div className="bs-moon" />
      <div className="bs-city bs-city--far" />
      <div className="bs-city bs-city--near" />
      <div className="bs-rain" />
    </div>
  );
}

// ── One storefront on the street ──
// state: locked | broken | fixed
export function Storefront({ shop, state, solved = 0, stars = 0, selected, onClick, small }) {
  return (
    <button
      type="button"
      className={`bs-store is-${state}${selected ? ' is-selected' : ''}${small ? ' is-small' : ''}`}
      style={{ '--sc': shop.color }}
      onClick={onClick}
      aria-label={`${shop.name}: ${state === 'locked' ? 'locked' : state === 'fixed' ? 'reopened' : `${solved} of 5 repairs done`}`}
    >
      <div className="bs-store-sign"><span className="bs-store-emoji">{shop.emoji}</span><span className="bs-store-name">{shop.name}</span></div>
      <div className="bs-store-awning" />
      <div className="bs-store-body">
        <div className="bs-store-window">
          <div className="bs-store-screen">
            {state === 'fixed' ? <span className="bs-open">OPEN</span> : state === 'broken' ? <span className="bs-err">ERR_GLITCH</span> : null}
          </div>
        </div>
        <div className="bs-store-door" />
        {state === 'locked' && <div className="bs-shutter"><Lock size={18} /></div>}
      </div>
      <div className="bs-store-foot">
        <span className="bs-pips">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < solved ? 'is-on' : ''} />)}</span>
        {stars > 0 && <span className="bs-store-stars">★ {stars}</span>}
      </div>
    </button>
  );
}
