import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// ── Night sky: twinkling stars and slow rising embers ──
export function Sky({ on = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0; let h = 0; let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const stars = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.2, p: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * 1.6 }));
    const embers = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0006 + Math.random() * 0.0012, d: Math.random() * Math.PI * 2, r: 0.6 + Math.random() * 1.6 }));
    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
        ctx.fillStyle = `rgba(235, 228, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const e of embers) {
        e.y -= e.v;
        e.d += 0.02;
        if (e.y < -0.02) { e.y = 1.02; e.x = Math.random(); }
        const x = (e.x + Math.sin(e.d) * 0.01) * w;
        const y = e.y * h;
        const g = ctx.createRadialGradient(x, y, 0, x, y, e.r * 5);
        g.addColorStop(0, 'rgba(255, 196, 110, 0.75)');
        g.addColorStop(1, 'rgba(255, 140, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, e.r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on]);
  return <canvas ref={ref} className="at-sky" aria-hidden="true" />;
}

// ── Typewriter text (click to finish) ──
export function Typed({ text, speed = 16, className, instant }) {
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
      {n < text.length && <span className="at-caret">▍</span>}
    </span>
  );
}

// ── Quill, the Archmage's owl ──
export function Quill({ size = 64, mood = 'calm' }) {
  return (
    <svg className={`at-quill at-quill--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="qbody" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#B08A5A" />
          <stop offset="100%" stopColor="#5C4127" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="38" rx="18" ry="21" fill="url(#qbody)" />
      <path d="M16 22 L20 8 L26 18 Z" fill="#5C4127" />
      <path d="M48 22 L44 8 L38 18 Z" fill="#5C4127" />
      <ellipse cx="32" cy="44" rx="11" ry="13" fill="#E9D8B4" opacity="0.85" />
      <path d="M26 42 q6 3 12 0 M25 47 q7 3 14 0 M27 52 q5 2 10 0" stroke="#B08A5A" strokeWidth="1.2" fill="none" />
      <circle cx="24.5" cy="28" r="7.5" fill="#F3E9D2" />
      <circle cx="39.5" cy="28" r="7.5" fill="#F3E9D2" />
      <g className="at-quill-eyes">
        <circle cx="24.5" cy="28" r="4.2" fill="#F5C76B" />
        <circle cx="39.5" cy="28" r="4.2" fill="#F5C76B" />
        <circle cx="24.5" cy="28" r="2.2" fill="#140F1F" />
        <circle cx="39.5" cy="28" r="2.2" fill="#140F1F" />
      </g>
      <path d="M30 32 L34 32 L32 37 Z" fill="#E59A3B" />
      {mood === 'happy' && <path d="M18 20 q6 -4 12 0 M34 20 q6 -4 12 0" stroke="#3a2a18" strokeWidth="1.6" fill="none" />}
      {mood === 'worried' && <path d="M18 18 l11 4 M46 18 l-11 4" stroke="#3a2a18" strokeWidth="1.6" fill="none" />}
    </svg>
  );
}

// ── Stars ──
export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="at-stars" aria-label={`${n} of ${of} stars`}>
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

// ── A potion flask that fills with the floor's colour ──
export function Flask({ color = '#7BE495', fill = 0.7, size = 160, bubbling = true }) {
  const id = React.useId().replace(/:/g, '');
  const top = 150 - fill * 92;
  return (
    <svg className="at-flask" width={size} height={size * 1.15} viewBox="0 0 160 184" aria-hidden="true">
      <defs>
        <clipPath id={`fc-${id}`}>
          <path d="M64 18 h32 v40 l40 72 a24 24 0 0 1 -21 36 h-70 a24 24 0 0 1 -21 -36 l40 -72 z" />
        </clipPath>
        <linearGradient id={`fl-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.95" />
          <stop offset="100%" stopColor={color} stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={`fg-${id}`} cx="50%" cy="70%" r="60%">
          <stop offset="0%" stopColor={color} stopOpacity="0.55" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="130" rx="78" ry="60" fill={`url(#fg-${id})`} />
      <g clipPath={`url(#fc-${id})`}>
        <motion.rect x="0" width="160" height="184" fill={`url(#fl-${id})`} initial={{ y: 184 }} animate={{ y: top }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
        <motion.path
          d={`M0 ${top} q20 -6 40 0 t40 0 t40 0 t40 0 v8 h-160 z`}
          fill={color}
          opacity="0.9"
          initial={{ x: 0, opacity: 0 }}
          animate={{ x: [-40, 0], opacity: 0.9 }}
          transition={{ x: { repeat: Infinity, duration: 2.4, ease: 'linear' }, opacity: { delay: 1.2 } }}
        />
        {bubbling && Array.from({ length: 9 }, (_, i) => (
          <motion.circle
            key={i}
            cx={50 + ((i * 37) % 60)}
            cy={170}
            r={2 + (i % 3)}
            fill="rgba(255,255,255,0.7)"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: [0, top + 6 - 170], opacity: [0, 0.9, 0] }}
            transition={{ duration: 1.6 + (i % 4) * 0.35, repeat: Infinity, delay: 1 + i * 0.27, ease: 'easeIn' }}
          />
        ))}
      </g>
      <path d="M64 18 h32 v40 l40 72 a24 24 0 0 1 -21 36 h-70 a24 24 0 0 1 -21 -36 l40 -72 z" fill="none" stroke="rgba(243,233,210,0.75)" strokeWidth="3" />
      <rect x="58" y="8" width="44" height="12" rx="3" fill="#8B5E34" stroke="rgba(243,233,210,0.6)" strokeWidth="2" />
      <path d="M48 120 q-6 14 0 30" stroke="rgba(255,255,255,0.35)" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// ── A small cauldron that reacts to the last cast ──
export function Cauldron({ state = 'idle', color = '#5EEAD4', size = 74 }) {
  const liquid = state === 'fail' ? '#8B5CF6' : state === 'error' ? '#64748B' : color;
  return (
    <svg className={`at-cauldron is-${state}`} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <g className="at-cauldron-steam">
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${30 + i * 10} 22 q-5 -7 0 -13 q5 -6 0 -12`} stroke={state === 'fail' ? 'rgba(139,92,246,0.6)' : 'rgba(243,233,210,0.35)'} strokeWidth="2.4" fill="none" strokeLinecap="round" style={{ animationDelay: `${i * 0.4}s` }} />
        ))}
      </g>
      <ellipse cx="40" cy="34" rx="28" ry="7" fill={liquid} className="at-cauldron-liquid" />
      <path d="M12 34 q0 32 28 32 q28 0 28 -32 z" fill="#1d1830" stroke="#3b3355" strokeWidth="2" />
      <ellipse cx="40" cy="34" rx="29" ry="7" fill="none" stroke="#4b4268" strokeWidth="3" />
      <path d="M22 64 l-5 10 M58 64 l5 10" stroke="#3b3355" strokeWidth="4" strokeLinecap="round" />
      {state === 'pass' && [0, 1, 2, 3].map((i) => <circle key={i} className="at-spark" cx={26 + i * 9} cy={30} r={2} fill={color} style={{ animationDelay: `${i * 0.15}s` }} />)}
    </svg>
  );
}

// ── An alchemical sigil per trial slot ──
const SIGILS = ['I', 'II', 'III', 'IV', 'V'];
export function Sigil({ index, big }) {
  return <span className={`at-sigil${big ? ' is-big' : ''}`}>{big ? '✦' : SIGILS[index % SIGILS.length]}</span>;
}
