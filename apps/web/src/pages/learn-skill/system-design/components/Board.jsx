// The patch bay: hardware modules bolted onto a perforated rack, joined by
// sagging patch cables. Traffic runs along the cables as little packets;
// overloaded modules shake and smoke, dead ones spark.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TYPES, canConnect, connectError } from '../engine/catalog.js';
import { fmtRps } from '../engine/sim.js';

export const W = 1000;
export const H = 560;
export const NW = 136;
export const NH = 78;

// Enamel faceplate colours and the ink printed on them.
export const FACE = {
  users: { bg: '#E8E0CC', ink: '#1F1B16', cable: '#D8CDB2' },
  geo: { bg: '#7D4E7A', ink: '#F4EEDF', cable: '#A56FA1' },
  cdn: { bg: '#3E7CB1', ink: '#F4EEDF', cable: '#5C9AD0' },
  ratelimit: { bg: '#C8432F', ink: '#F4EEDF', cable: '#E06A52' },
  lb: { bg: '#E2A52E', ink: '#1F1B16', cable: '#F0BE52' },
  app: { bg: '#E8632B', ink: '#1F1B16', cable: '#F2824F' },
  cache: { bg: '#2E8C83', ink: '#F4EEDF', cable: '#43AFA4' },
  queue: { bg: '#7F9A3A', ink: '#F4EEDF', cable: '#9CB955' },
  worker: { bg: '#B4BE5A', ink: '#1F1B16', cable: '#C6CF74' },
  db: { bg: '#2D4A7A', ink: '#F4EEDF', cable: '#5276B0' },
  replica: { bg: '#5F84BC', ink: '#F4EEDF', cable: '#86A6D6' },
};

// Hand-drawn pictograms, one per kind of hardware.
const G = {
  users: <><circle cx="6" cy="7" r="2.4" /><circle cx="12" cy="5.6" r="2.8" /><circle cx="18" cy="7" r="2.4" /><path d="M2 17c.6-3.2 2.2-5 4-5M22 17c-.6-3.2-2.2-5-4-5M6.5 19c.8-4.4 3-6.6 5.5-6.6s4.7 2.2 5.5 6.6" /></>,
  geo: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c-3 3-3 14 0 17M12 3.5c3 3 3 14 0 17" /></>,
  cdn: <><path d="M4 15c4-1 8-5 9-11 3 3 4 9 1 13-3 2-7 1-10-2z" /><path d="M10 13l6-6M9 20h8M13 17v3" /></>,
  ratelimit: <><path d="M4 20V8M20 20V8M4 8h16" /><path d="M12 8v12M8 12l4 2 4-2" /></>,
  lb: <><path d="M3 12h6M9 12l9-6M9 12h9M9 12l9 6" /><circle cx="19.5" cy="6" r="1.6" /><circle cx="19.5" cy="12" r="1.6" /><circle cx="19.5" cy="18" r="1.6" /></>,
  app: <><rect x="4" y="4" width="16" height="6" rx="1" /><rect x="4" y="14" width="16" height="6" rx="1" /><path d="M7 7h4M7 17h4" /><circle cx="17" cy="7" r=".9" /><circle cx="17" cy="17" r=".9" /></>,
  cache: <path d="M13.5 2.5L5 13.5h6l-1.5 8 9-11.5h-6z" />,
  queue: <><rect x="3" y="5" width="4" height="14" rx="1" /><rect x="10" y="5" width="4" height="14" rx="1" /><rect x="17" y="5" width="4" height="14" rx="1" /></>,
  worker: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>,
  db: <><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" /></>,
  replica: <><ellipse cx="9" cy="6" rx="5.5" ry="2.2" /><path d="M3.5 6v10c0 1.2 2.5 2.2 5.5 2.2M14.5 6v3" /><ellipse cx="15" cy="11" rx="5.5" ry="2.2" /><path d="M9.5 11v8c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-8" /></>,
};
export function Glyph({ type, size = 16 }) {
  return <svg className="hg-glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{G[type]}</svg>;
}

const PACKET = { static: '#9FD3FF', read: '#B9F5C8', write: '#FFD98A', async: '#FFB27A' };

const outPort = (n) => ({ x: n.x + NW + 4, y: n.y + NH / 2 + 6 });
const inPort = (n) => ({ x: n.x - 4, y: n.y + NH / 2 + 6 });
// A patch cable hangs: both handles pull down a little, more for long runs.
function curve(a, b) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const dx = Math.max(34, Math.abs(b.x - a.x) * 0.32);
  const sag = 16 + dist * 0.16;
  return { a, c1: { x: a.x + dx, y: a.y + sag }, c2: { x: b.x - dx, y: b.y + sag }, b };
}
const pathOf = (c) => `M${c.a.x},${c.a.y} C${c.c1.x},${c.c1.y} ${c.c2.x},${c.c2.y} ${c.b.x},${c.b.y}`;
function at(c, t) {
  const m = 1 - t;
  return {
    x: m * m * m * c.a.x + 3 * m * m * t * c.c1.x + 3 * m * t * t * c.c2.x + t * t * t * c.b.x,
    y: m * m * m * c.a.y + 3 * m * m * t * c.c1.y + 3 * m * t * t * c.c2.y + t * t * t * c.b.y,
  };
}

export function nodeSummary(n) {
  const c = n.cfg || {};
  switch (n.type) {
    case 'users': return 'THE WORLD';
    case 'app': return `${c.size}×${c.count}${c.autoscale ? `→${c.max}` : ''}`;
    case 'replica': return `${c.size}×${c.count}`;
    case 'worker': return `×${c.count}`;
    case 'db': return `${c.size}${(c.shards || 1) > 1 ? ` ${c.shards}SH` : ''}${c.replication === 'sync' ? ' SYN' : ''}${c.failover ? ' FO' : ''}`;
    case 'cache': return `${c.size} ${Math.round(TYPES.cache.sizes[c.size].hit * 100)}%`;
    case 'ratelimit': return String(c.limit).toUpperCase();
    case 'geo': return 'ROUTE';
    case 'cdn': return 'EDGE';
    case 'lb': return 'SPLIT';
    case 'queue': return 'BUFFER';
    default: return '';
  }
}

function statusOf(info) {
  if (!info) return 'idle';
  if (info.down || info.orphan) return 'down';
  if ((info.u || 0) > 1) return 'over';
  if ((info.u || 0) > 0.8) return 'hot';
  if ((info.load || 0) > 0) return 'ok';
  return 'idle';
}
const LED_OF = { idle: 'off', ok: 'green', hot: 'amber', over: 'red', down: 'dead' };

function MiniGauge({ u }) {
  const k = Math.max(0, Math.min(1.5, u)) / 1.5;
  const ang = -70 + k * 140;
  return (
    <svg className="hg-mini" viewBox="0 0 40 24" aria-hidden="true">
      <path d="M5 21 A16 16 0 0 1 35 21" className="hg-mini-face" />
      <path d="M29.6 9.2 A16 16 0 0 1 35 21" className="hg-mini-red" />
      <line x1="20" y1="21" x2="20" y2="7" className="hg-mini-needle" style={{ transform: `rotate(${ang}deg)` }} />
      <circle cx="20" cy="21" r="2" className="hg-mini-hub" />
    </svg>
  );
}

export default function Board({ graph, onChange, selected, onSelect, tick, running, regions, onToast, motionOn = true, shake = 0, coach = false }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [scale, setScale] = useState(1);
  const [link, setLink] = useState(null); // { from, x, y }
  const drag = useRef(null);
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const graphRef = useRef(graph);
  graphRef.current = graph;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    setScale(el.clientWidth / W);
    return () => ro.disconnect();
  }, []);

  const toV = useCallback((e) => {
    const r = wrap.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }, [scale]);

  const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
  const linkFrom = link && byId[link.from];

  const onNodeDown = (e, n) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    onSelect({ node: n.id });
    if (running) return;
    const p = toV(e);
    drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y, moved: false };
    wrap.current.setPointerCapture?.(e.pointerId);
  };
  const onPortDown = (e, n) => {
    e.stopPropagation();
    e.preventDefault();
    if (running) return;
    const p = toV(e);
    setLink({ from: n.id, ...p });
    wrap.current.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (link) { const p = toV(e); setLink((l) => l && { ...l, ...p }); return; }
    const d = drag.current;
    if (!d) return;
    const p = toV(e);
    const x = Math.max(6, Math.min(W - NW - 6, p.x - d.dx));
    const y = Math.max(6, Math.min(H - NH - 6, p.y - d.dy));
    d.moved = true;
    onChange({ ...graphRef.current, nodes: graphRef.current.nodes.map((m) => (m.id === d.id ? { ...m, x: Math.round(x), y: Math.round(y) } : m)) }, { transient: true });
  };
  const onUp = (e) => {
    if (link) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]');
      const to = el?.getAttribute('data-node');
      const from = byId[link.from];
      if (to && to !== link.from && byId[to]) {
        const target = byId[to];
        if (graph.edges.some(([a, b]) => a === link.from && b === to)) onToast?.('Those two are already patched together.');
        else if (!canConnect(from.type, target.type)) onToast?.(connectError(from.type, target.type));
        else onChange({ ...graph, edges: [...graph.edges, [link.from, to]] }, { plugged: true });
      }
      setLink(null);
      return;
    }
    if (drag.current?.moved) onChange(graphRef.current);
    drag.current = null;
  };

  // ── packets, smoke and sparks on a canvas over the cables ──
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();
    const parts = [];
    const smoke = [];
    const sparks = [];
    const acc = {};
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      const s = cv.clientWidth / W;
      if (cv.width !== Math.round(cv.clientWidth * dpr)) { cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
      ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const tk = tickRef.current;
      const g = graphRef.current;
      const nodes = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
      if (tk && motionOn) {
        for (const [key, f] of Object.entries(tk.edges || {})) {
          const [a, b] = key.split('>');
          if (!nodes[a] || !nodes[b]) continue;
          for (const kind of ['static', 'read', 'write', 'async']) {
            const amt = f[kind];
            if (!amt) continue;
            const rate = Math.min(14, 1 + Math.log10(1 + amt) * 2.4);
            const k = `${key}|${kind}`;
            acc[k] = (acc[k] || 0) + rate * dt;
            while (acc[k] >= 1) { acc[k] -= 1; parts.push({ a, b, kind, t: 0, v: 0.55 + Math.random() * 0.4 }); }
          }
        }
        for (const [id, info] of Object.entries(tk.nodes || {})) {
          const n = nodes[id];
          if (!n) continue;
          if ((info.u || 0) > 1 && !info.down) {
            const k = `smoke|${id}`;
            acc[k] = (acc[k] || 0) + Math.min(14, 4 + (info.u - 1) * 10) * dt;
            while (acc[k] >= 1) {
              acc[k] -= 1;
              smoke.push({ x: n.x + 20 + Math.random() * (NW - 40), y: n.y + 4, vx: (Math.random() - 0.5) * 14, vy: -26 - Math.random() * 18, r: 5 + Math.random() * 4, life: 1.6, max: 1.6 });
            }
          }
          if (info.down || (info.drop || 0) > 0.02) {
            const k = `spark|${id}`;
            acc[k] = (acc[k] || 0) + (info.down ? 5 : 3 + info.drop * 18) * dt;
            while (acc[k] >= 1) {
              acc[k] -= 1;
              const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
              const sp = 70 + Math.random() * 90;
              sparks.push({ x: n.x + NW / 2 + (Math.random() - 0.5) * NW * 0.6, y: n.y + NH / 2, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.55 });
            }
          }
        }
      }
      // packets: shape tells the kind (square static, round read, diamond write, small async)
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        const na = nodes[p.a];
        const nb = nodes[p.b];
        p.t += dt * p.v;
        if (!na || !nb || p.t >= 1) { parts.splice(i, 1); continue; }
        const pt = at(curve(outPort(na), inPort(nb)), p.t);
        ctx.fillStyle = PACKET[p.kind];
        ctx.strokeStyle = 'rgba(20,16,10,.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (p.kind === 'static') ctx.rect(pt.x - 2.6, pt.y - 2.6, 5.2, 5.2);
        else if (p.kind === 'write') { ctx.moveTo(pt.x, pt.y - 3.6); ctx.lineTo(pt.x + 3.6, pt.y); ctx.lineTo(pt.x, pt.y + 3.6); ctx.lineTo(pt.x - 3.6, pt.y); ctx.closePath(); }
        else ctx.arc(pt.x, pt.y, p.kind === 'async' ? 2.2 : 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      for (let i = smoke.length - 1; i >= 0; i -= 1) {
        const m = smoke[i];
        m.life -= dt;
        if (m.life <= 0) { smoke.splice(i, 1); continue; }
        m.x += m.vx * dt; m.y += m.vy * dt; m.r += 9 * dt;
        const a = (m.life / m.max) * 0.5;
        ctx.beginPath();
        ctx.fillStyle = `rgba(196,186,170,${a})`;
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s2 = sparks[i];
        s2.life -= dt;
        if (s2.life <= 0) { sparks.splice(i, 1); continue; }
        s2.vy += 260 * dt;
        const ox = s2.x; const oy = s2.y;
        s2.x += s2.vx * dt; s2.y += s2.vy * dt;
        ctx.strokeStyle = `rgba(255,${170 + Math.round(s2.life * 120)},80,${Math.min(1, s2.life * 2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(s2.x, s2.y); ctx.stroke();
      }
      if (parts.length > 1400) parts.splice(0, parts.length - 1400);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [motionOn]);

  const selEdge = selected?.edge;
  const usersNode = graph.nodes.find((n) => n.type === 'users');
  const coachTarget = coach && usersNode && graph.nodes.find((n) => canConnect('users', n.type));

  return (
    <div
      ref={wrap}
      className={`hg-bay${running ? ' is-running' : ''}${link ? ' is-linking' : ''}${shake ? (shake % 2 ? ' is-jolt-a' : ' is-jolt-b') : ''}`}
      style={{ height: H * scale }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerDown={() => onSelect(null)}
    >
      <div className="hg-bay-perf" />
      <div className="hg-bay-rail hg-bay-rail--l" /><div className="hg-bay-rail hg-bay-rail--r" />
      <svg className="hg-cables" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {graph.edges.map(([a, b]) => {
          const na = byId[a]; const nb = byId[b];
          if (!na || !nb) return null;
          const c = curve(outPort(na), inPort(nb));
          const key = `${a}>${b}`;
          const f = tick?.edges?.[key];
          const busy = f && (f.static + f.read + f.write + f.async) > 0;
          const repl = na.type === 'db' && nb.type === 'replica';
          const isSel = selEdge === key;
          const mid = at(c, 0.5);
          const d = pathOf(c);
          return (
            <g key={key} className={`hg-cable${busy ? ' is-busy' : ''}${repl ? ' is-repl' : ''}${isSel ? ' is-selected' : ''}`} style={{ '--cc': FACE[na.type].cable }}>
              <path d={d} className="hg-cable-shadow" transform="translate(0,5)" />
              <path d={d} className="hg-cable-body" />
              <path d={d} className="hg-cable-shine" transform="translate(0,-1.3)" />
              <path d={d} className="hg-cable-hit" onPointerDown={(e) => { e.stopPropagation(); onSelect({ edge: key }); }} />
              {repl && <text x={mid.x} y={mid.y - 8} className="hg-cable-label">REPLICATES</text>}
              {isSel && !running && (
                <g transform={`translate(${mid.x},${mid.y})`} className="hg-cable-cut" onPointerDown={(e) => { e.stopPropagation(); onChange({ ...graph, edges: graph.edges.filter(([x, y]) => `${x}>${y}` !== key) }); onSelect(null); }}>
                  <circle r="13" /><path d="M-5,-5 L5,5 M5,-5 L-5,5" />
                </g>
              )}
            </g>
          );
        })}
        {linkFrom && (() => {
          const d = pathOf(curve(outPort(linkFrom), { x: link.x, y: link.y }));
          return (
            <g className="hg-cable is-live" style={{ '--cc': FACE[linkFrom.type].cable }}>
              <path d={d} className="hg-cable-shadow" transform="translate(0,5)" />
              <path d={d} className="hg-cable-body" />
              <circle cx={link.x} cy={link.y} r="6" className="hg-cable-plug" />
            </g>
          );
        })()}
        {coachTarget && !running && !graph.edges.length && (
          <path d={pathOf(curve(outPort(usersNode), inPort(coachTarget)))} className="hg-cable-ghost" />
        )}
      </svg>
      <canvas ref={canvas} className="hg-particles" />
      <div className="hg-mods" style={{ transform: `scale(${scale})` }}>
        {graph.nodes.map((n) => {
          const T = TYPES[n.type];
          const face = FACE[n.type];
          const info = tick?.nodes?.[n.id];
          const st = statusOf(info);
          const u = info?.u || 0;
          const isSel = selected?.node === n.id;
          const target = linkFrom && linkFrom.id !== n.id ? (canConnect(linkFrom.type, n.type) ? ' is-target' : ' is-nope') : '';
          return (
            <div
              key={n.id}
              data-node={n.id}
              className={`hg-mod is-${st}${isSel ? ' is-selected' : ''}${target}`}
              style={{ left: n.x, top: n.y, width: NW, height: NH, '--face': face.bg, '--ink': face.ink }}
              onPointerDown={(e) => onNodeDown(e, n)}
              role="button"
              tabIndex={0}
              aria-label={`${T.label} ${nodeSummary(n)}`}
              onKeyDown={(e) => { if (e.key === 'Enter') onSelect({ node: n.id }); }}
            >
              <div className="hg-mod-band">
                <span className={`hg-led is-${LED_OF[st]}`} />
                <span className="hg-mod-name">{T.short}</span>
                {regions && T.regional && <span className="hg-mod-region">{n.cfg.region.toUpperCase()}</span>}
                <Glyph type={n.type} size={14} />
              </div>
              <div className="hg-mod-body">
                <div className="hg-mod-lcd">{nodeSummary(n)}</div>
                {n.type !== 'users' && n.type !== 'geo' && n.type !== 'cdn' ? <MiniGauge u={u} /> : <span className="hg-mod-vent" />}
              </div>
              <div className="hg-mod-foot">
                {n.type === 'users' ? (tick ? `${fmtRps(tick.offered)} req/s` : 'requests out') : info?.down ? 'NO POWER' : info && info.load > 0 ? `${fmtRps(info.load)}/s · ${Math.round(u * 100)}%` : running ? 'idle' : ''}
              </div>
              {st === 'down' && <div className="hg-mod-stamp">{info?.orphan ? 'NO DATA' : 'OFFLINE'}</div>}
              {n.type !== 'users' && <span className="hg-jack hg-jack--in" aria-hidden="true" />}
              {T.to.length > 0 && (
                <span
                  className={`hg-jack hg-jack--out${coachTarget && n.id === usersNode.id && !graph.edges.length ? ' is-coach' : ''}`}
                  onPointerDown={(e) => onPortDown(e, n)}
                  title={running ? '' : n.type === 'db' ? 'Drag to a replica to replicate' : 'Drag a cable from here'}
                />
              )}
            </div>
          );
        })}
      </div>
      {link && <div className="hg-bay-hint">Drop the plug on a module</div>}
      {coachTarget && !running && !graph.edges.length && <div className="hg-bay-hint hg-bay-hint--soft">Pull a cable from the orange jack on the right of a module</div>}
    </div>
  );
}
