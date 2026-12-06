import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { groupHue, tokenize } from '../engine/explain.js';

// ── Background: drifting hex digits and faint grid, on a canvas ──
export function DataRain({ on = true }) {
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
    const glyphs = '0123456789ABCDEF.*+?^$[]()|\\';
    const cols = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0006 + Math.random() * 0.0016, a: 0.05 + Math.random() * 0.12, c: glyphs[Math.floor(Math.random() * glyphs.length)], t: 0 }));
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '13px "JetBrains Mono", monospace';
      for (const d of cols) {
        d.y += d.v;
        d.t += 1;
        if (d.t % 24 === 0) d.c = glyphs[Math.floor(Math.random() * glyphs.length)];
        if (d.y > 1.05) { d.y = -0.05; d.x = Math.random(); }
        for (let k = 0; k < 6; k += 1) {
          ctx.fillStyle = `rgba(57, 255, 136, ${d.a * (1 - k / 6)})`;
          ctx.fillText(k === 0 ? d.c : glyphs[(k * 7 + Math.floor(d.y * 100)) % glyphs.length], d.x * w, (d.y * h) - k * 15);
        }
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [on]);
  return <canvas ref={ref} className="cr-rain" aria-hidden="true" />;
}

// ── Typewriter text (click to finish) ──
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
      {n < text.length && <span className="cr-caret">▌</span>}
    </span>
  );
}

// ── Scramble-in text: random glyphs settle into the real message ──
export function Scramble({ text, duration = 1400, instant, className }) {
  const [out, setOut] = useState(instant ? text : '');
  useEffect(() => {
    if (instant) { setOut(text); return undefined; }
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*@$';
    const t0 = performance.now();
    let raf = 0;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      const fixed = Math.floor(k * text.length);
      let s = '';
      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (i < fixed || ch === ' ' || ch === '\n') s += ch;
        else s += glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      setOut(s);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, duration, instant]);
  return <span className={className}>{out}</span>;
}

// ── Oriole, the handler: a small stylised bird in a radar ring ──
export function Oriole({ size = 52, mood = 'calm' }) {
  return (
    <svg className={`cr-oriole cr-oriole--${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#07140f" stroke="#39FF88" strokeOpacity="0.5" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="21" fill="none" stroke="#39FF88" strokeOpacity="0.18" />
      <path d="M14 38 C 20 26, 34 22, 46 26 L 54 22 L 50 30 C 46 40, 30 46, 14 38 Z" fill="#FFB000" />
      <path d="M22 36 C 28 30, 38 30, 44 32 C 38 38, 30 40, 22 36 Z" fill="#1a1205" />
      <circle cx="44" cy="27" r="2" fill="#07140f" />
      <path d="M50 26 L 58 25 L 51 29 Z" fill="#e0e0e0" />
      <path d="M16 38 L 8 44 L 18 41 Z" fill="#1a1205" />
    </svg>
  );
}

export function Stars({ n = 0, max = 3, size = 14 }) {
  return (
    <span className="cr-stars" aria-label={`${n} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} size={size} className={i < n ? 'cr-star on' : 'cr-star'} fill={i < n ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

// ── Coloured pattern source, token by token ──
export function PatternTokens({ pattern }) {
  const toks = useMemo(() => tokenize(pattern), [pattern]);
  return toks.map((t, i) => (
    <span key={i} className={`cr-tk cr-tk--${t.kind}${t.kind === 'group' || (t.kind === 'look') ? ` cr-gh${groupHue(t.group)}` : ''}`}>{t.text}</span>
  ));
}

// ── Text with matches and capture groups highlighted ──
// spans: [{ start, end, groups: [{ n, start, end }] }]
export function Highlighted({ text, spans = [], className = '', showBreaks = false }) {
  const nodes = useMemo(() => {
    const n = text.length;
    const matchAt = new Int32Array(n).fill(-1);
    const groupAt = new Int32Array(n).fill(0);
    const zeros = {};
    spans.forEach((s, si) => {
      if (s.end === s.start) { (zeros[s.start] = zeros[s.start] || []).push(si); return; }
      for (let i = s.start; i < s.end && i < n; i += 1) matchAt[i] = si;
      const gs = [...s.groups].sort((a, b) => (b.end - b.start) - (a.end - a.start));
      for (const g of gs) for (let i = g.start; i < g.end && i < n; i += 1) groupAt[i] = g.n;
    });
    const out = [];
    let i = 0;
    let key = 0;
    while (i <= n) {
      if (zeros[i]) out.push(<span key={`z${key++}`} className="cr-zero" title="zero-width match" />);
      if (i === n) break;
      const m = matchAt[i];
      const g = groupAt[i];
      let j = i + 1;
      while (j < n && matchAt[j] === m && groupAt[j] === g && !zeros[j]) j += 1;
      let chunk = text.slice(i, j);
      if (showBreaks) chunk = chunk.replace(/\n/g, '⏎\n');
      if (m < 0) out.push(<span key={key++}>{chunk}</span>);
      else {
        const first = i === spans[m].start;
        const last = j === spans[m].end;
        out.push(
          <mark key={key++} className={`cr-mk${m % 2 ? ' alt' : ''}${g ? ` cr-g${groupHue(g)}` : ''}${first ? ' first' : ''}${last ? ' last' : ''}`}>{chunk}</mark>,
        );
      }
      i = j;
    }
    return out;
  }, [text, spans, showBreaks]);
  return <span className={`cr-hl ${className}`}>{nodes}</span>;
}

// Make invisible characters visible in short values (extract chips).
export const visible = (s) => (s === null || s === undefined ? '∅' : s === '' ? '(empty)' : s.replace(/\n/g, '⏎').replace(/ /g, '·'));

// ── Signal waveform: the cleaner your pattern, the cleaner the wave ──
export function SignalWave({ score = 0, ok = false, error = false, on = true }) {
  const ref = useRef(null);
  const state = useRef({ score, ok, error });
  state.current = { score, ok, error };
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let raf = 0;
    let t = 0;
    let shown = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const s = state.current;
      shown += ((s.error ? 0 : s.score) - shown) * 0.08;
      t += 0.06;
      const color = s.error ? '255, 59, 92' : s.ok ? '57, 255, 136' : shown > 0.6 ? '255, 176, 0' : '63, 208, 255';
      for (let pass = 0; pass < 2; pass += 1) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const u = x / w;
          const clean = Math.sin(u * 22 + t) * 0.55 + Math.sin(u * 7 - t * 0.6) * 0.25;
          const noise = (Math.random() * 2 - 1) * (1 - shown) * 1.2;
          const env = Math.sin(u * Math.PI);
          const y = h / 2 + (clean * shown + noise) * env * (h * 0.36);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = pass ? `rgba(${color}, 0.95)` : `rgba(${color}, 0.25)`;
        ctx.lineWidth = pass ? 1.6 : 5;
        ctx.stroke();
      }
      if (on) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return <canvas ref={ref} className="cr-wave" aria-hidden="true" />;
}
