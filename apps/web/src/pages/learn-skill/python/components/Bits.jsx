import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// The Alchemist's Notebook: everything is drawn as if in iron-gall ink on
// vellum. These are the shared drawing bits: the page's SVG filters, dust
// in the light, Quill the owl, gold-leaf stars and the potion bottle.

// ── SVG filters used across the game (ink wobble, watercolour bleed) ──
export function InkDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="at-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="at-rough-lg" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="8" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="at-wash" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="2.2" />
        </filter>
        <pattern id="at-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#2B1D12" strokeWidth="0.8" opacity="0.55" />
        </pattern>
        <pattern id="at-hatch-x" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#2B1D12" strokeWidth="0.7" opacity="0.4" />
          <line x1="0" y1="3.5" x2="7" y2="3.5" stroke="#2B1D12" strokeWidth="0.5" opacity="0.25" />
        </pattern>
        <pattern id="at-stipple" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.7" fill="#2B1D12" opacity="0.35" />
          <circle cx="6.5" cy="6" r="0.6" fill="#2B1D12" opacity="0.3" />
        </pattern>
        <linearGradient id="at-goldleaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F6E3A1" />
          <stop offset="40%" stopColor="#C9962E" />
          <stop offset="65%" stopColor="#F2D37C" />
          <stop offset="100%" stopColor="#9C6F1C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// ── Dust drifting through a shaft of window light ──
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
    const motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.00025, vy: -0.0001 - Math.random() * 0.0003, r: 0.5 + Math.random() * 1.5, p: Math.random() * 6.28 }));
    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.6 + m.p) * 0.00012;
        m.y += m.vy;
        if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        // Brighter inside the diagonal beam of light from the top left.
        const beam = Math.max(0, 1 - Math.abs((m.x * w - m.y * h * 0.55) - w * 0.18) / (w * 0.22));
        const a = 0.08 + 0.5 * beam * (0.6 + 0.4 * Math.sin(t * 1.3 + m.p));
        ctx.fillStyle = `rgba(150, 105, 40, ${a})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on]);
  return <canvas ref={ref} className="at-sky" aria-hidden="true" />;
}

// ── Text written out as if by a quill (click to finish) ──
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
      {n < text.length && <span className="at-caret">✒</span>}
    </span>
  );
}

// ── Quill, the Archmage's owl, as an ink-and-wash drawing ──
export function Quill({ size = 64, mood = 'calm' }) {
  return (
    <svg className={`at-quill at-quill--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g filter="url(#at-rough)">
        <ellipse cx="32" cy="39" rx="17" ry="20" fill="#C9A26B" opacity="0.55" />
        <path d="M15 38 C15 22 22 15 32 15 C42 15 49 22 49 38 C49 52 42 59 32 59 C22 59 15 52 15 38 Z" fill="none" stroke="#2B1D12" strokeWidth="1.6" />
        <path d="M18 22 L19 9 L27 17 M46 22 L45 9 L37 17" fill="#8A6A44" stroke="#2B1D12" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M24 44 q8 4 16 0 M23 49 q9 4 18 0 M25 54 q7 3 14 0" stroke="#5A4430" strokeWidth="1" fill="none" />
        <path d="M17 40 q-4 8 2 16 M47 40 q4 8 -2 16" stroke="#2B1D12" strokeWidth="1.2" fill="none" />
        <circle cx="25" cy="29" r="7.2" fill="#F4EAD3" stroke="#2B1D12" strokeWidth="1.3" />
        <circle cx="39" cy="29" r="7.2" fill="#F4EAD3" stroke="#2B1D12" strokeWidth="1.3" />
      </g>
      <g className="at-quill-eyes">
        <circle cx="25" cy="29" r="3.8" fill="#C9962E" />
        <circle cx="39" cy="29" r="3.8" fill="#C9962E" />
        <circle cx="25" cy="29" r="2" fill="#1d130b" />
        <circle cx="39" cy="29" r="2" fill="#1d130b" />
      </g>
      <path d="M30 33 L34 33 L32 38 Z" fill="#B4512B" stroke="#2B1D12" strokeWidth="0.8" />
      {mood === 'happy' && <path d="M18 20 q7 -4 13 0 M33 20 q7 -4 13 0" stroke="#2B1D12" strokeWidth="1.6" fill="none" strokeLinecap="round" />}
      {mood === 'worried' && <path d="M18 18 l11 4 M46 18 l-11 4" stroke="#2B1D12" strokeWidth="1.6" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

// ── Gold-leaf stars, pressed into the page ──
export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="at-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={i < n ? 'is-on' : ''}
          initial={animate ? { scale: 2.4, rotate: -40, opacity: 0 } : false}
          animate={animate ? { scale: 1, rotate: 0, opacity: 1 } : undefined}
          transition={{ delay: 0.5 + i * 0.3, type: 'spring', stiffness: 380, damping: 16 }}
        >
          <path d="M12 2.2l2.9 6.4 7 .8-5.2 4.7 1.5 6.9L12 17.5 5.8 21l1.5-6.9L2.1 9.4l7-.8z" fill={i < n ? 'url(#at-goldleaf)' : 'none'} stroke={i < n ? '#7a5512' : '#8A7356'} strokeWidth="1.2" strokeLinejoin="round" />
        </motion.svg>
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

// ── A corked potion bottle with a paper label, filling with the floor's pigment ──
export function Flask({ color = '#3F8A7A', fill = 0.7, size = 160, bubbling = true, label }) {
  const id = React.useId().replace(/:/g, '');
  const top = 156 - fill * 96;
  const body = 'M66 20 h28 v34 c0 6 4 9 10 13 c22 13 34 33 34 55 c0 30 -24 52 -58 52 c-34 0 -58 -22 -58 -52 c0 -22 12 -42 34 -55 c6 -4 10 -7 10 -13 z';
  return (
    <svg className="at-flask" width={size} height={size * 1.15} viewBox="0 0 160 184" aria-hidden="true">
      <defs>
        <clipPath id={`fc-${id}`}><path d={body} /></clipPath>
      </defs>
      <ellipse cx="80" cy="176" rx="56" ry="6" fill="#2B1D12" opacity="0.15" />
      <g clipPath={`url(#fc-${id})`}>
        <rect width="160" height="184" fill="#F7EFDC" />
        <motion.rect x="0" width="160" height="184" fill={color} opacity="0.75" filter="url(#at-wash)" initial={{ y: 184 }} animate={{ y: top }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />
        {bubbling && Array.from({ length: 8 }, (_, i) => (
          <motion.circle
            key={i}
            cx={44 + ((i * 29) % 72)}
            cy={170}
            r={2 + (i % 3)}
            fill="none"
            stroke="#2B1D12"
            strokeWidth="0.9"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: [0, top + 8 - 170], opacity: [0, 0.8, 0] }}
            transition={{ duration: 1.8 + (i % 4) * 0.35, repeat: Infinity, delay: 1.2 + i * 0.3, ease: 'easeIn' }}
          />
        ))}
        <rect x="0" y="0" width="160" height="184" fill="url(#at-hatch)" opacity="0.18" />
      </g>
      <g filter="url(#at-rough)">
        <path d={body} fill="none" stroke="#2B1D12" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M40 104 c-6 12 -6 28 2 40" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7" />
        <path d="M60 6 h40 l-3 16 h-34 z" fill="#A47148" stroke="#2B1D12" strokeWidth="2" />
        <path d="M64 11 h32 M65 16 h30" stroke="#2B1D12" strokeWidth="0.8" opacity="0.5" />
        {label && (
          <g>
            <path d="M38 112 h84 l-4 34 h-76 z" fill="#F4EAD3" stroke="#2B1D12" strokeWidth="1.5" />
            <text x="80" y="134" textAnchor="middle" className="at-flask-label">{label}</text>
          </g>
        )}
      </g>
    </svg>
  );
}

// ── Roman numeral seal per trial slot ──
const SIGILS = ['I', 'II', 'III', 'IV', 'V'];
export function Sigil({ index, big }) {
  return <span className={`at-sigil${big ? ' is-big' : ''}`}>{big ? '✠' : SIGILS[index % SIGILS.length]}</span>;
}

// ── A wax seal (used for badges and the gilded mark) ──
export function WaxSeal({ size = 56, color = '#A3261C', children, pressed = true }) {
  const id = React.useId().replace(/:/g, '');
  const blob = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const r = 26 + ((i * 37) % 5) - (i % 3 === 0 ? 2.5 : 0);
      pts.push(`${(32 + Math.cos(a) * r).toFixed(1)},${(32 + Math.sin(a) * r).toFixed(1)}`);
    }
    return `M${pts.join(' L')} Z`;
  }, []);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`at-wax${pressed ? '' : ' is-unpressed'}`} aria-hidden="true">
      <defs>
        <radialGradient id={`wx-${id}`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="45%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor="#2B1D12" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <path d={blob} fill={pressed ? color : '#D9C9A6'} filter="url(#at-rough)" />
      <path d={blob} fill={pressed ? `url(#wx-${id})` : 'none'} stroke={pressed ? 'none' : '#8A7356'} strokeDasharray={pressed ? undefined : '3 3'} />
      <circle cx="32" cy="32" r="17" fill="none" stroke={pressed ? 'rgba(0,0,0,0.35)' : '#8A7356'} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="15.5" fill="none" stroke={pressed ? 'rgba(255,255,255,0.22)' : 'none'} strokeWidth="0.8" />
      <foreignObject x="14" y="14" width="36" height="36">
        <div className="at-wax-inner">{children}</div>
      </foreignObject>
    </svg>
  );
}

// ── A printer's flourish to divide sections ──
export function Fleuron({ className = '' }) {
  return (
    <svg className={`at-fleuron ${className}`} viewBox="0 0 160 14" aria-hidden="true">
      <path d="M2 7 H62 M98 7 H158" stroke="currentColor" strokeWidth="0.9" />
      <path d="M68 7 c4 -6 9 -6 12 0 c3 6 8 6 12 0 M80 7 c-3 -5 -3 -5 0 -6 c3 1 3 1 0 6 c-3 5 -3 5 0 6 c3 -1 3 -1 0 -6" stroke="currentColor" strokeWidth="1" fill="none" />
      <circle cx="64" cy="7" r="1.4" fill="currentColor" />
      <circle cx="96" cy="7" r="1.4" fill="currentColor" />
    </svg>
  );
}
