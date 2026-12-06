import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// ── Background: a slow field of drifting light streaks (time currents) ──
export function TimeField({ on = true }) {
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
    const colors = ['79,227,255', '255,95,210', '255,194,79', '169,139,255'];
    const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + 0.2, p: Math.random() * 6.28 }));
    const streaks = Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0008 + Math.random() * 0.0018, len: 40 + Math.random() * 140, c: colors[Math.floor(Math.random() * colors.length)] }));
    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        ctx.fillStyle = `rgba(210,225,255,${0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.p))})`;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.28); ctx.fill();
      }
      for (const s of streaks) {
        s.x += s.v;
        if (s.x * w - s.len > w) { s.x = -0.1; s.y = Math.random(); }
        const x = s.x * w; const y = s.y * h;
        const g = ctx.createLinearGradient(x - s.len, y, x, y);
        g.addColorStop(0, `rgba(${s.c},0)`);
        g.addColorStop(1, `rgba(${s.c},0.55)`);
        ctx.strokeStyle = g; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x - s.len, y); ctx.lineTo(x, y); ctx.stroke();
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on]);
  return <canvas ref={ref} className="tb-field" aria-hidden="true" />;
}

// ── ECHO, the Bureau's archive AI: a ring of time around an hourglass ──
export function Echo({ size = 56, mood = 'calm' }) {
  const c = mood === 'alarm' ? '#FF7A6B' : mood === 'happy' ? '#9DFF5C' : '#4FE3FF';
  return (
    <svg className={`tb-echo tb-echo--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#0A1028" stroke={c} strokeOpacity="0.35" strokeWidth="2" />
      <g className="tb-echo-ring">
        <circle cx="32" cy="32" r="24" fill="none" stroke={c} strokeWidth="2" strokeDasharray="6 5" />
      </g>
      <path d="M23 18 h18 M23 46 h18 M24 18 q0 9 8 14 q-8 5 -8 14 M40 18 q0 9 -8 14 q8 5 8 14" stroke={c} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M27 42 q5 -5 10 0 z" fill={c} className="tb-echo-sand" />
      <circle cx="32" cy="31" r="1.6" fill={c} className="tb-echo-grain" />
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
      {n < text.length && <span className="tb-caret">▍</span>}
    </span>
  );
}

export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="tb-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.span
          key={i}
          className={i < n ? 'is-on' : ''}
          style={{ fontSize: size }}
          initial={animate ? { scale: 0, rotate: -120 } : false}
          animate={animate ? { scale: 1, rotate: 0 } : undefined}
          transition={{ delay: 0.6 + i * 0.25, type: 'spring', stiffness: 300, damping: 14 }}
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

// Inline `code` in lesson text.
export function Rich({ text }) {
  const parts = String(text).split(/(`[^`]+`)/g);
  return <>{parts.map((p, i) => (p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
}
