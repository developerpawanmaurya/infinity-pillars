import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Users, Globe, Satellite, ShieldAlert, Split, Server, Zap, ListOrdered, Cog, Database, Copy, Skull } from 'lucide-react';
import { TYPES, canConnect, connectError } from '../engine/catalog.js';
import { fmtRps } from '../engine/sim.js';

export const W = 1000;
export const H = 560;
export const NW = 132;
export const NH = 68;

export const ICONS = { users: Users, geo: Globe, cdn: Satellite, ratelimit: ShieldAlert, lb: Split, app: Server, cache: Zap, queue: ListOrdered, worker: Cog, db: Database, replica: Copy };
const KIND_COLOR = { static: '#4DA3FF', read: '#5CF2A6', write: '#FFC857', async: '#FF9E64' };

const outPort = (n) => ({ x: n.x + NW, y: n.y + NH / 2 });
const inPort = (n) => ({ x: n.x, y: n.y + NH / 2 });
function curve(a, b) {
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
  return { a, c1: { x: a.x + dx, y: a.y }, c2: { x: b.x - dx, y: b.y }, b };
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
    case 'users': return 'phones & browsers';
    case 'app': return `${c.size} × ${c.count}${c.autoscale ? ` → ${c.max}` : ''}`;
    case 'replica': return `${c.size} × ${c.count}`;
    case 'worker': return `× ${c.count}`;
    case 'db': return `${c.size}${(c.shards || 1) > 1 ? ` · ${c.shards} shards` : ''}${c.replication === 'sync' ? ' · sync' : ''}${c.failover ? ' · failover' : ''}`;
    case 'cache': return `${c.size} · ${Math.round(TYPES.cache.sizes[c.size].hit * 100)}% hits`;
    case 'ratelimit': return c.limit;
    default: return '';
  }
}

function statusOf(info) {
  if (!info) return 'idle';
  if (info.down) return 'down';
  if (info.orphan) return 'down';
  if ((info.u || 0) > 1) return 'over';
  if ((info.u || 0) > 0.8) return 'hot';
  return 'ok';
}

export default function Board({ graph, onChange, selected, onSelect, tick, running, regions, onToast, motionOn = true }) {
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

  // ── pointer handling: move blocks, draw links ──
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
    const x = Math.max(0, Math.min(W - NW, p.x - d.dx));
    const y = Math.max(0, Math.min(H - NH, p.y - d.dy));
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
        if (graph.edges.some(([a, b]) => a === link.from && b === to)) onToast?.('Those two are already connected.');
        else if (!canConnect(from.type, target.type)) onToast?.(connectError(from.type, target.type));
        else onChange({ ...graph, edges: [...graph.edges, [link.from, to]] });
      }
      setLink(null);
      return;
    }
    if (drag.current?.moved) onChange(graphRef.current);
    drag.current = null;
  };

  // ── particles ──
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    let raf = 0;
    let last = performance.now();
    const parts = [];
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
            const rate = Math.min(16, 1.2 + Math.log10(1 + amt) * 2.6);
            const k = `${key}|${kind}`;
            acc[k] = (acc[k] || 0) + rate * dt;
            while (acc[k] >= 1) { acc[k] -= 1; parts.push({ a, b, kind, t: 0, v: 0.75 + Math.random() * 0.5, j: (Math.random() - 0.5) * 6 }); }
          }
        }
        for (const [id, info] of Object.entries(tk.nodes || {})) {
          const n = nodes[id];
          if (!n || !(info.drop > 0.01 || info.down)) continue;
          const k = `spark|${id}`;
          acc[k] = (acc[k] || 0) + (info.down ? 4 : 3 + info.drop * 20) * dt;
          while (acc[k] >= 1) {
            acc[k] -= 1;
            const ang = Math.random() * Math.PI * 2;
            sparks.push({ x: n.x + NW / 2, y: n.y + NH / 2, vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 90, life: 0.7 });
          }
        }
      }
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        const na = nodes[p.a];
        const nb = nodes[p.b];
        p.t += dt * p.v;
        if (!na || !nb || p.t >= 1) { parts.splice(i, 1); continue; }
        const pt = at(curve(outPort(na), inPort(nb)), p.t);
        ctx.beginPath();
        ctx.fillStyle = KIND_COLOR[p.kind];
        ctx.shadowColor = KIND_COLOR[p.kind];
        ctx.shadowBlur = 8;
        ctx.arc(pt.x, pt.y + p.j * 0.4, p.kind === 'async' ? 2.2 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s2 = sparks[i];
        s2.life -= dt;
        if (s2.life <= 0) { sparks.splice(i, 1); continue; }
        s2.x += s2.vx * dt; s2.y += s2.vy * dt;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,77,109,${s2.life / 0.7})`;
        ctx.shadowColor = '#FF4D6D';
        ctx.shadowBlur = 10;
        ctx.arc(s2.x, s2.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (parts.length > 1500) parts.splice(0, parts.length - 1500);
      ctx.shadowBlur = 0;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [motionOn]);

  const selEdge = selected?.edge;
  return (
    <div
      ref={wrap}
      className={`hg-board${running ? ' is-running' : ''}${link ? ' is-linking' : ''}`}
      style={{ height: H * scale }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerDown={() => onSelect(null)}
    >
      <div className="hg-board-grid" />
      <svg className="hg-edges" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <marker id="hg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4a5875" /></marker>
        </defs>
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
          return (
            <g key={key} className={`hg-edge${busy ? ' is-busy' : ''}${repl ? ' is-repl' : ''}${isSel ? ' is-selected' : ''}`}>
              <path d={pathOf(c)} className="hg-edge-hit" onPointerDown={(e) => { e.stopPropagation(); onSelect({ edge: key }); }} />
              <path d={pathOf(c)} className="hg-edge-line" markerEnd="url(#hg-arrow)" />
              {isSel && !running && (
                <g transform={`translate(${mid.x},${mid.y})`} className="hg-edge-del" onPointerDown={(e) => { e.stopPropagation(); onChange({ ...graph, edges: graph.edges.filter(([x, y]) => `${x}>${y}` !== key) }); onSelect(null); }}>
                  <circle r="11" /><path d="M-4,-4 L4,4 M4,-4 L-4,4" />
                </g>
              )}
              {repl && <text x={mid.x} y={mid.y - 6} className="hg-edge-label">replicates</text>}
            </g>
          );
        })}
        {link && byId[link.from] && <path d={pathOf(curve(outPort(byId[link.from]), { x: link.x, y: link.y }))} className="hg-edge-temp" />}
      </svg>
      <canvas ref={canvas} className="hg-particles" />
      <div className="hg-nodes" style={{ transform: `scale(${scale})` }}>
        {graph.nodes.map((n) => {
          const T = TYPES[n.type];
          const Icon = ICONS[n.type];
          const info = tick?.nodes?.[n.id];
          const st = statusOf(info);
          const u = info?.u || 0;
          const isSel = selected?.node === n.id;
          return (
            <div
              key={n.id}
              data-node={n.id}
              className={`hg-node is-${st}${isSel ? ' is-selected' : ''}`}
              style={{ left: n.x, top: n.y, width: NW, height: NH, '--c': T.color }}
              onPointerDown={(e) => onNodeDown(e, n)}
              role="button"
              tabIndex={0}
              aria-label={`${T.label} ${nodeSummary(n)}`}
              onKeyDown={(e) => { if (e.key === 'Enter') onSelect({ node: n.id }); }}
            >
              <div className="hg-node-head">
                <span className="hg-node-icon"><Icon size={15} /></span>
                <span className="hg-node-name">{T.short}</span>
                {regions && T.regional && <span className="hg-node-region">{n.cfg.region.toUpperCase()}</span>}
              </div>
              <div className="hg-node-sub">{nodeSummary(n)}</div>
              {n.type !== 'users' && n.type !== 'geo' && n.type !== 'cdn' && (
                <div className="hg-node-bar"><div style={{ width: `${Math.min(100, u * 100)}%` }} /></div>
              )}
              {info && n.type !== 'users' && !info.down && info.load > 0 && <div className="hg-node-load">{fmtRps(info.load)}/s · {Math.round((info.u || 0) * 100)}%</div>}
              {n.type === 'users' && tick && <div className="hg-node-load">{fmtRps(tick.offered)} req/s</div>}
              {(info?.down) && <div className="hg-node-down"><Skull size={13} /> DOWN</div>}
              {T.to.length > 0 && !running && (
                <span className="hg-port" onPointerDown={(e) => onPortDown(e, n)} title={n.type === 'db' ? 'Drag to a replica to replicate' : 'Drag to connect'} />
              )}
              <span className="hg-port-in" />
            </div>
          );
        })}
      </div>
      {link && <div className="hg-board-hint">Release on a block to connect</div>}
      {!graph.edges.length && !running && <div className="hg-board-hint hg-board-hint--soft">Drag from a block's glowing dot to another block to connect them</div>}
    </div>
  );
}
