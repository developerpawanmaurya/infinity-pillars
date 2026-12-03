import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// ── Rain on the window ──
export function Rain({ on, density = 140 }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!on) return undefined;
    const canvas = ref.current;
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
    const drops = Array.from({ length: density }, () => ({ x: Math.random() * w, y: Math.random() * h, l: 8 + Math.random() * 18, v: 6 + Math.random() * 9, o: 0.05 + Math.random() * 0.18 }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      for (const d of drops) {
        ctx.strokeStyle = `rgba(200, 210, 230, ${d.o})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.l * 0.18, d.y + d.l);
        ctx.stroke();
        d.y += d.v; d.x -= d.v * 0.18;
        if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 100); }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on, density]);
  if (!on) return null;
  return <canvas ref={ref} className="dn-rain" aria-hidden="true" />;
}

// ── Typewriter text ──
export function Typed({ text, speed = 18, className, onDone, instant }) {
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
  }, [text, instant]);
  return (
    <span className={className} onClick={() => setN(text.length)}>
      {text.slice(0, n)}
      {n < text.length && <span className="dn-caret">▍</span>}
    </span>
  );
}

// ── Portraits: high-contrast silhouettes ──
export function Portrait({ who = 'chief', size = 56 }) {
  const hat = who !== 'mae';
  return (
    <svg className={`dn-portrait dn-portrait--${who}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={`pg-${who}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={who === 'mae' ? '#3b4a5c' : who === 'suspect' ? '#5c2a2a' : '#4a4236'} />
          <stop offset="100%" stopColor="#0E0E10" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#pg-${who})`} />
      <ellipse cx="32" cy="58" rx="22" ry="14" fill="#050506" />
      <ellipse cx="32" cy="30" rx="10" ry="12" fill="#050506" />
      {hat ? (
        <>
          <ellipse cx="32" cy="21" rx="19" ry="3.5" fill="#050506" />
          <path d="M20 21 Q22 8 32 9 Q42 8 44 21 Z" fill="#050506" />
          <rect x="21" y="17" width="22" height="2.4" fill={who === 'suspect' ? '#C1272D' : '#3a352d'} />
        </>
      ) : (
        <path d="M20 30 Q19 14 32 15 Q45 14 44 30 Q43 40 46 44 Q38 38 32 39 Q26 38 18 44 Q21 40 20 30Z" fill="#050506" />
      )}
      <rect x="25" y="29" width="14" height="1.6" fill="rgba(237,230,214,0.25)" />
    </svg>
  );
}

// ── Star row ──
export function Stars({ n = 0, of = 3, size = 14, animate = false }) {
  return (
    <span className="dn-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          initial={animate ? { scale: 0, rotate: -40, opacity: 0 } : false}
          animate={animate ? { scale: i < n ? 1 : 0.8, rotate: 0, opacity: 1 } : undefined}
          transition={animate ? { delay: 0.5 + i * 0.35, type: 'spring', stiffness: 320, damping: 14 } : undefined}
        >
          <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill={i < n ? '#F2C14E' : 'none'} stroke={i < n ? '#F2C14E' : '#5b5750'} strokeWidth="1.6" />
        </motion.svg>
      ))}
    </span>
  );
}

// ── Count up a number ──
export function CountUp({ to, duration = 1100, delay = 0 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      setV(Math.round(to * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, delay]);
  return <>{v.toLocaleString()}</>;
}

export const fmt = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' && !Number.isInteger(v)) return String(Math.round(v * 100) / 100);
  return String(v);
};

// ── Result grid ──
export function ResultTable({ columns, rows, max = 200, compact = false, mask = false }) {
  if (!columns) return null;
  const shown = rows.slice(0, max);
  return (
    <div className={`dn-table-wrap${compact ? ' dn-table-wrap--compact' : ''}`}>
      <table className="dn-table">
        <thead>
          <tr>{columns.map((c, i) => <th key={i}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i} style={{ animationDelay: `${Math.min(i, 20) * 18}ms` }}>
              {r.map((v, j) => (
                <td key={j} className={v === null ? 'is-null' : typeof v === 'number' ? 'is-num' : ''}>
                  {mask ? <span className="dn-redact">{'█'.repeat(Math.min(10, Math.max(3, fmt(v).length)))}</span> : fmt(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > max && <div className="dn-table-more">+ {rows.length - max} more rows</div>}
    </div>
  );
}
