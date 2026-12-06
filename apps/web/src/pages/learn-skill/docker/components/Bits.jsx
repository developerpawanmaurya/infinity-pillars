import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// Drifting stars, a slow lighthouse beam and rolling fog over the night harbour.
export function Sky({ on = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0; let h = 0; let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    window.addEventListener('resize', resize);
    const stars = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random() * 0.6, r: Math.random() * 1.2 + 0.2, p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.4 }));
    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        ctx.fillStyle = `rgba(220, 238, 255, ${0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.s + s.p))})`;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.28); ctx.fill();
      }
      // lighthouse beam
      const a = Math.sin(t * 0.35) * 0.5;
      const ox = w * 0.9; const oy = h * 0.28;
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, w * 0.9);
      g.addColorStop(0, 'rgba(255, 220, 140, 0.16)'); g.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox - Math.cos(a - 0.12) * w, oy + Math.sin(a - 0.12) * w * 0.5 + 40); ctx.lineTo(ox - Math.cos(a + 0.12) * w, oy + Math.sin(a + 0.12) * w * 0.5 + 40); ctx.closePath(); ctx.fill();
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on]);
  return <canvas ref={ref} className="hb-sky" aria-hidden="true" />;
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

// Captain Ines Varga, drawn as a badge.
export function Captain({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="hb-captain">
      <circle cx="32" cy="32" r="30" fill="#0F2A3F" stroke="#FFB547" strokeWidth="2" />
      <circle cx="32" cy="36" r="13" fill="#E8B98F" />
      <path d="M14 28 q18 -22 36 0 l-3 4 q-15 -8 -30 0 z" fill="#F5F7FA" stroke="#C7D3DE" />
      <path d="M12 30 h40 v4 h-40 z" fill="#1D63ED" />
      <circle cx="32" cy="23" r="4" fill="#FFB547" />
      <circle cx="27" cy="37" r="1.6" fill="#1A1A1A" /><circle cx="37" cy="37" r="1.6" fill="#1A1A1A" />
      <path d="M27 43 q5 4 10 0" stroke="#7A3E2B" strokeWidth="1.8" fill="none" strokeLinecap="round" />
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

// A ship-container silhouette used for the hub card and the port map.
export function ContainerStack({ colors, cols = 4, w = 34, h = 16 }) {
  return (
    <>
      {colors.map((c, i) => (
        <rect key={`${c}-${i}`} x={(i % cols) * (w + 3)} y={-Math.floor(i / cols) * (h + 3)} width={w} height={h} rx="2" fill={c} opacity="0.92" />
      ))}
    </>
  );
}
