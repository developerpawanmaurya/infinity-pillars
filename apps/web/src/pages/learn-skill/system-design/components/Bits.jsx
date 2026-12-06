// Small hardware pieces shared by every screen of the machine room:
// stars punched like inspection stamps, rolling counters, analog dials, LEDs.
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export function Stars({ n, size = 18, of = 3, animate = false }) {
  return (
    <span className="hg-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <motion.svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={i < n ? 'is-on' : ''}
          initial={animate && i < n ? { scale: 2.4, rotate: -30, opacity: 0 } : false}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ delay: 0.9 + i * 0.35, type: 'spring', stiffness: 420, damping: 18 }}
        >
          <path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.5l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" />
        </motion.svg>
      ))}
    </span>
  );
}

export function CountUp({ to, delay = 0, dur = 900 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now) => {
      const k = Math.max(0, Math.min(1, (now - start) / dur));
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, dur]);
  return <>{v.toLocaleString()}</>;
}

// Mechanical counter: each digit is a drum that rolls to its value.
export function Odometer({ value, digits = 5, className = '' }) {
  const s = String(Math.max(0, Math.round(value))).padStart(digits, '0').slice(-Math.max(digits, String(Math.round(value)).length));
  return (
    <span className={`hg-odo ${className}`} aria-label={String(Math.round(value))}>
      {s.split('').map((d, i) => (
        <span key={i} className="hg-odo-cell" aria-hidden="true">
          <span className="hg-odo-drum" style={{ transform: `translateY(${-Number(d) * 10}%)` }}>
            {'0123456789'.split('').map((x) => <span key={x}>{x}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}

export function Led({ state = 'off', size = 9 }) {
  return <span className={`hg-led is-${state}`} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Screws() {
  return (
    <>
      <i className="hg-screw hg-screw--tl" aria-hidden="true" />
      <i className="hg-screw hg-screw--tr" aria-hidden="true" />
      <i className="hg-screw hg-screw--bl" aria-hidden="true" />
      <i className="hg-screw hg-screw--br" aria-hidden="true" />
    </>
  );
}

// An analog panel meter. `value` and the zone edges are in the same units;
// the scale runs 0..max over a 100° arc, and anything past max pins the needle.
export function Dial({ value, max, redFrom, amberFrom, label, readout, unit, marks = [], wobble = 0, bad = false, size = 'md' }) {
  const k = Math.max(0, Math.min(1.06, max > 0 ? value / max : 0));
  const sweep = 100;
  const ang = -sweep / 2 + k * sweep + wobble;
  const cx = 100; const cy = 108; const r = 84;
  const pt = (f, rr = r) => {
    const a = ((-sweep / 2 + f * sweep) * Math.PI) / 180;
    return [cx + rr * Math.sin(a), cy - rr * Math.cos(a)];
  };
  const arc = (f0, f1, rr = r) => {
    const [x0, y0] = pt(f0, rr); const [x1, y1] = pt(f1, rr);
    return `M${x0.toFixed(2)},${y0.toFixed(2)} A${rr},${rr} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
  };
  const ticks = [];
  for (let i = 0; i <= 20; i += 1) {
    const f = i / 20;
    const [x0, y0] = pt(f, r - (i % 5 === 0 ? 11 : 6));
    const [x1, y1] = pt(f, r);
    ticks.push(<line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className={i % 5 === 0 ? 'is-major' : ''} />);
  }
  const red = redFrom != null && redFrom < max ? Math.max(0, redFrom / max) : null;
  const amber = amberFrom != null && amberFrom < max ? Math.max(0, amberFrom / max) : null;
  return (
    <div className={`hg-dial hg-dial--${size}${bad ? ' is-bad' : ''}`}>
      <svg viewBox="0 0 200 118" aria-hidden="true">
        <path d={arc(0, 1, r + 3)} className="hg-dial-rim" />
        {amber != null && <path d={arc(amber, red ?? 1, r - 3)} className="hg-dial-amber" />}
        {red != null && <path d={arc(red, 1, r - 3)} className="hg-dial-red" />}
        <g className="hg-dial-ticks">{ticks}</g>
        {marks.map((m) => {
          const f = Math.min(1, m.at / max);
          const [x, y] = pt(f, r + 10);
          return <text key={m.label} x={x} y={y} textAnchor="middle" className="hg-dial-mark">{m.label}</text>;
        })}
        <text x={cx} y={cy - 34} textAnchor="middle" className="hg-dial-label">{label}</text>
        <g className="hg-dial-needle" style={{ transform: `rotate(${ang}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
          <line x1={cx} y1={cy + 8} x2={cx} y2={cy - r + 4} />
        </g>
        <circle cx={cx} cy={cy} r="7" className="hg-dial-hub" />
      </svg>
      <div className="hg-dial-readout"><b>{readout}</b>{unit && <small>{unit}</small>}</div>
    </div>
  );
}

export function Avatar({ size = 30 }) {
  return (
    <span className="hg-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 32 32"><circle cx="16" cy="13" r="6" /><path d="M5 30c1.5-6.5 6-9.5 11-9.5S25.5 23.5 27 30" /><path d="M10 11c0-5 3-7.5 6-7.5s6.4 2.2 6.4 7.6c-2-.3-6.2-1.5-7.8-4-1 2.1-2.6 3.4-4.6 3.9z" className="hair" /></svg>
    </span>
  );
}
