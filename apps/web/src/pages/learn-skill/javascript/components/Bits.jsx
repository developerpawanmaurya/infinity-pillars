import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Facade, inkOf } from './art.jsx';

export { Patch } from './art.jsx';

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

// ── The paper street behind everything: a printed sky, sun and drifting clouds ──
export function Skyline({ on = true }) {
  return (
    <div className={`bs-sky${on ? '' : ' is-still'}`} aria-hidden="true">
      <div className="bs-grain" />
      <div className="bs-sun" />
      <svg className="bs-cloud bs-cloud--a" viewBox="0 0 160 60"><path d="M20 50 q-18 0 -14 -16 q4 -12 20 -8 q4 -20 28 -18 q14 -14 34 -2 q20 -8 30 10 q22 0 18 20 q-2 14 -22 14 z" /></svg>
      <svg className="bs-cloud bs-cloud--b" viewBox="0 0 160 60"><path d="M20 50 q-18 0 -14 -16 q4 -12 20 -8 q4 -20 28 -18 q14 -14 34 -2 q20 -8 30 10 q22 0 18 20 q-2 14 -22 14 z" /></svg>
    </div>
  );
}

// ── One storefront on the street ──
// state: locked | broken | fixed
export function Storefront({ shop, state, solved = 0, stars = 0, selected, onClick, small, here }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`bs-store is-${state}${selected ? ' is-selected' : ''}${small ? ' is-small' : ''}`}
      style={{ '--sc': inkOf(shop) }}
      onClick={onClick}
      aria-label={`${shop.name}: ${state === 'locked' ? 'locked' : state === 'fixed' ? 'reopened' : `${solved} of 5 repairs done`}`}
    >
      {here && <span className="bs-here">You are here</span>}
      <Facade shop={shop} state={state} solved={solved} uid={`${shop.id}${small ? 's' : ''}`} />
      {!small && (
        <span className="bs-store-tag">
          <span className="bs-store-n">No. {shop.n}</span>
          {stars > 0 ? <span className="bs-store-stars">★ {stars}</span> : <span className="bs-store-state">{state === 'locked' ? 'Shuttered' : state === 'fixed' ? 'Open' : `${solved}/5 fixed`}</span>}
        </span>
      )}
    </Tag>
  );
}
