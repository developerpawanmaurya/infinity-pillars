import React, { useEffect, useRef, useState } from 'react';

// ── Drifting starfield with parallax layers and the odd streak ──
export function Starfield({ on = true, speed = 1 }) {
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
    const layers = [0.08, 0.2, 0.5].map((v, li) => Array.from({ length: [160, 80, 30][li] }, () => ({ x: Math.random(), y: Math.random(), r: (li + 1) * 0.45 + Math.random() * 0.5, v, tw: Math.random() * 6 })));
    const tints = ['rgba(180,220,255,', 'rgba(255,255,255,', 'rgba(255,214,170,'];
    let streak = null;
    let t = 0;
    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      layers.forEach((stars, li) => {
        for (const s of stars) {
          s.x -= (s.v * speed) / 600;
          if (s.x < -0.01) { s.x = 1.01; s.y = Math.random(); }
          const a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.tw));
          ctx.fillStyle = `${tints[(li + Math.floor(s.tw)) % 3]}${a})`;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      if (!streak && Math.random() < 0.004) streak = { x: Math.random() * w, y: Math.random() * h * 0.6, life: 1 };
      if (streak) {
        const g = ctx.createLinearGradient(streak.x, streak.y, streak.x - 120, streak.y - 40);
        g.addColorStop(0, `rgba(160,240,255,${streak.life})`);
        g.addColorStop(1, 'rgba(160,240,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(streak.x, streak.y); ctx.lineTo(streak.x - 120, streak.y - 40); ctx.stroke();
        streak.x += 9; streak.y += 3; streak.life -= 0.03;
        if (streak.life <= 0) streak = null;
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on, speed]);
  return <canvas ref={ref} className="gh-stars" aria-hidden="true" />;
}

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

// ── VESTA: a breathing ring of light ──
export function Vesta({ size = 56, mood = 'calm' }) {
  return (
    <div className={`gh-vesta gh-vesta--${mood}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <defs>
          <radialGradient id="vg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0FFFC" />
            <stop offset="35%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#0E7490" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="gh-vesta-halo" cx="32" cy="32" r="30" fill="url(#vg)" opacity="0.35" />
        <circle cx="32" cy="32" r="22" fill="none" stroke="#5EEAD4" strokeWidth="1.5" strokeDasharray="4 3" className="gh-vesta-ring" />
        <circle cx="32" cy="32" r="15" fill="none" stroke="#A7F3D0" strokeWidth="1" opacity="0.6" className="gh-vesta-ring2" />
        <circle cx="32" cy="32" r="7" fill="url(#vg)" className="gh-vesta-core" />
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
