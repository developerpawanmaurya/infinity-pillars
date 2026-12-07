import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Turtle, Rabbit, Scissors, Check, X as XIcon } from 'lucide-react';
import { orderItems, treeOf, hashOf } from '../engine/mechanics.js';
import { paintCells, paintDims, fewestCoins } from '../engine/more.js';
import { treeLayout, bfsQueue, dijkstraDist, edgeId, heapPath, dpModel, dpCells, OPENERS, RPN_OPS, adjacency } from '../engine/algos.js';

// One view per stage kind. Each gets { stage, st, onMove, oracle, flash }:
// onMove(action) submits a move, oracle is the move the Oracle is pointing at
// (or null), and flash = { action, ok, n } marks the last move for a moment.
const cls = (...xs) => xs.filter(Boolean).join(' ');
const flashCls = (flash, a) => (flash && flash.action === a ? (flash.ok ? 'is-good' : 'is-bad') : '');
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi'];

function Strip({ label, children }) {
  return <div className="dg-strip"><span className="dg-strip-label">{label}</span><span className="dg-strip-body">{children}</span></div>;
}

// ── shared SVG tree ──
function TreeSvg({ nodes, ghosts = [], onTap, mark = {}, hot, oracle, flash, label = (p) => p, sub, faded = [] }) {
  const all = [...nodes, ...ghosts];
  const { pos, depth } = treeLayout(all);
  // Deep, sparse trees (like a call tree) would crowd their bottom row, so
  // they are spread out by inorder rank instead of by halving.
  const spread = depth >= 4;
  const W = spread ? Math.max(100, all.length * 7.5) : 100;
  const rank = spread ? Object.fromEntries([...all].sort((a, b) => pos[a][0] - pos[b][0]).map((p, i) => [p, (i + 0.5) / all.length])) : null;
  const H = Math.max(1, depth) * 22 + (sub ? 25 : 19);
  const xy = (p) => [6 + (spread ? rank[p] : pos[p][0]) * (W - 12), 9.5 + pos[p][1] * 22];
  return (
    <svg className="dg-tree" viewBox={`0 0 ${W} ${H}`} role="group">
      {all.filter((p) => p !== '').map((p) => {
        const par = p.slice(0, -1);
        if (!all.includes(par)) return null;
        const [x1, y1] = xy(par);
        const [x2, y2] = xy(p);
        return <path key={`e${p}`} d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${y1 + 2} ${x2} ${y2}`} className={cls('dg-tree-edge', ghosts.includes(p) && 'is-ghost', faded.includes(p) && 'is-faded')} />;
      })}
      {ghosts.map((p) => {
        const [x, y] = xy(p);
        const a = `@${p}`;
        return (
          <g key={`g${p}`} className={cls('dg-node is-ghost', oracle === a && 'is-oracle', flashCls(flash, a))} onClick={() => onTap(a)} role="button" tabIndex={0} aria-label={`empty spot ${p || 'root'}`} onKeyDown={(e) => e.key === 'Enter' && onTap(a)}>
            <circle cx={x} cy={y} r="4.4" />
            <text x={x} y={y + 1.6}>+</text>
          </g>
        );
      })}
      {nodes.map((p) => {
        const [x, y] = xy(p);
        const long = String(label(p)).length > 3;
        return (
          <g key={`n${p}`} className={cls('dg-node', mark[p] !== undefined && 'is-done', hot === p && 'is-hot', oracle === p && 'is-oracle', flashCls(flash, p), faded.includes(p) && 'is-faded')} onClick={() => onTap && onTap(p)} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined} onKeyDown={(e) => onTap && e.key === 'Enter' && onTap(p)}>
            <circle cx={x} cy={y} r={long ? 6.2 : 5.4} />
            <text x={x} y={y + 1.5} className={long ? 'is-long' : ''}>{label(p)}</text>
            {mark[p] !== undefined && <text x={x + 5.6} y={y - 4.6} className="dg-node-badge">{mark[p]}</text>}
            {sub && <text x={x} y={y + 10} className="dg-node-sub">{sub(p)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// ── graph ──
function GraphSvg({ stage, st, onMove, oracle, flash }) {
  const g = stage.graph;
  const X = (p) => p[0] * 1.6;
  const Y = (p) => p[1] * 0.9 + 5;
  const mark = stage.rule === 'set' ? {} : Object.fromEntries(st.seq.map((id, i) => [id, i + 1]));
  const dist = stage.rule === 'dijkstra' ? dijkstraDist(g, stage.start, st.seq) : null;
  const kruskal = stage.rule === 'kruskal';
  const walked = stage.rule === 'exact' ? new Set(st.seq.slice(1).map((n, i) => [st.seq[i], n].sort().join('-'))) : new Set();
  return (
    <svg className="dg-graph" viewBox="0 0 160 100" role="group">
      <defs>
        <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 L3 5 z" fill="#2a1d14" /></marker>
      </defs>
      {g.edges.map((e) => {
        const a = g.nodes[e[0]];
        const b = g.nodes[e[1]];
        const id = edgeId(e);
        const taken = (kruskal && st.seq.includes(id)) || walked.has([e[0], e[1]].sort().join('-'));
        const dx = X(b) - X(a);
        const dy = Y(b) - Y(a);
        const len = Math.hypot(dx, dy) || 1;
        const k = g.directed ? 7.5 / len : 0;
        const mx = (X(a) + X(b)) / 2;
        const my = (Y(a) + Y(b)) / 2;
        return (
          <g key={id} className={cls('dg-edge', taken && 'is-taken', kruskal && 'is-pickable', oracle === id && 'is-oracle', flashCls(flash, id))} onClick={kruskal ? () => onMove(id) : undefined} role={kruskal ? 'button' : undefined} tabIndex={kruskal ? 0 : undefined} aria-label={kruskal ? `edge ${e[0]} to ${e[1]}, cost ${e[2]}` : undefined} onKeyDown={(ev) => kruskal && ev.key === 'Enter' && onMove(id)}>
            <line x1={X(a)} y1={Y(a)} x2={X(b) - dx * k} y2={Y(b) - dy * k} markerEnd={g.directed ? 'url(#dg-arrow)' : undefined} />
            {kruskal && <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} className="dg-edge-hit" />}
            {e[2] !== undefined && (
              <g className="dg-weight">
                <rect x={mx - 4.6} y={my - 3.8} width="9.2" height="7.4" rx="1" />
                <text x={mx} y={my + 1.6}>{e[2]}</text>
              </g>
            )}
          </g>
        );
      })}
      {Object.entries(g.nodes).map(([n, p]) => {
        const isNode = !kruskal;
        const inMst = kruskal && st.seq.some((id) => id.split('-').includes(n));
        const picked = stage.rule === 'set' && st.seq.includes(n);
        const r = n.length > 2 ? 8 : 5.8;
        return (
          <g key={n} className={cls('dg-node', (mark[n] || inMst || picked) && 'is-done', stage.focus === n && 'is-focus', oracle === n && 'is-oracle', flashCls(flash, n), !isNode && 'is-static')} onClick={isNode ? () => onMove(n) : undefined} role={isNode ? 'button' : undefined} tabIndex={isNode ? 0 : undefined} aria-label={isNode ? `node ${n}` : undefined} onKeyDown={(ev) => isNode && ev.key === 'Enter' && onMove(n)}>
            <circle cx={X(p)} cy={Y(p)} r={r} />
            <text x={X(p)} y={Y(p) + 1.6} className={n.length > 2 ? 'is-long' : ''}>{n}</text>
            {mark[n] && <text x={X(p) + r} y={Y(p) - 4.6} className="dg-node-badge">{mark[n]}</text>}
            {picked && <text x={X(p) + r} y={Y(p) - 4.6} className="dg-node-badge">✓</text>}
            {dist && (
              <g className={cls('dg-dist', mark[n] && 'is-final')}>
                <rect x={X(p) - 5.2} y={Y(p) + (p[1] > 80 ? -16 : 7.6)} width="10.4" height="7.4" rx="3.7" />
                <text x={X(p)} y={Y(p) + (p[1] > 80 ? -10.8 : 12.8)}>{dist[n] === Infinity ? '∞' : dist[n]}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── order ──
function OrderView({ stage, st, onMove, oracle, flash }) {
  const items = orderItems(stage);
  const mark = Object.fromEntries(st.seq.map((id, i) => [id, i + 1]));
  const labelOf = Object.fromEntries(items.map((x) => [x.id, x.label]));
  let body;
  let extra = null;
  if (stage.layout === 'graph') {
    body = <GraphSvg stage={stage} st={st} onMove={onMove} oracle={oracle} flash={flash} />;
    if (stage.rule === 'set') {
      extra = <Strip label="Adjacency list"><code className="dg-adj">{stage.focus} → [{st.seq.join(', ')}{st.seq.length < stage.targets.length ? (st.seq.length ? ', …' : '…') : ''}]</code></Strip>;
    } else if (stage.rule === 'exact' && stage.graph.edges[0][2] !== undefined) {
      const adj = adjacency(stage.graph);
      const toll = st.seq.slice(1).reduce((s, n, i) => s + (adj[st.seq[i]].find(([m]) => m === n)?.[1] || 0), 0);
      extra = <Strip label="Route"><span className="dg-route">{st.seq.join(' → ') || 'start at A'}</span><span className="dg-toll">{st.seq.length - 1 > 0 ? `${st.seq.length - 1} tunnel${st.seq.length > 2 ? 's' : ''} · toll ${toll}` : ''}</span></Strip>;
    }
  } else if (stage.layout === 'tree') {
    const t = treeOf(stage);
    const paths = Object.keys(t);
    let faded = [];
    if (stage.rule === 'memo') {
      const done = new Set(st.seq.map((p) => t[p]));
      faded = paths.filter((p) => !mark[p] && done.has(t[p]) && !st.seq.some((q) => p.startsWith(q) && q !== p && false));
    }
    const heapIdx = stage.tree.heap ? Object.fromEntries(stage.tree.heap.map((_, i) => [heapPath(i), i])) : null;
    const setMark = stage.rule === 'set' ? Object.fromEntries(st.seq.map((p) => [p, '✓'])) : mark;
    body = <TreeSvg nodes={paths} label={(p) => t[p]} onTap={onMove} mark={setMark} oracle={oracle} flash={flash} faded={faded} sub={heapIdx ? (p) => `[${heapIdx[p]}]` : undefined} />;
    if (heapIdx) extra = <div className="dg-heap-array">{stage.tree.heap.map((v, i) => <span key={i} className={cls('dg-cell', st.seq.includes(heapPath(i)) && 'is-hot')}><b>{v}</b><i>{i}</i></span>)}</div>;
    if (stage.rule === 'memo') extra = <Strip label="Memo">{st.seq.length ? st.seq.map((p) => <span key={p} className="dg-chip is-done">{t[p]}</span>) : <em className="dg-dim">empty</em>}<span className="dg-dim">{faded.length ? `${faded.length} call${faded.length > 1 ? 's' : ''} answered from memory` : ''}</span></Strip>;
  } else if (stage.layout === 'chain') {
    body = (
      <div className="dg-chain">
        <div className="dg-chain-head">head → <code>{stage.list.head}</code></div>
        <div className="dg-chain-cards">
          {Object.entries(stage.list.nodes).map(([addr, n], i) => (
            <button key={addr} className={cls('dg-chain-card', mark[addr] && 'is-done', oracle === addr && 'is-oracle', flashCls(flash, addr))} style={{ '--tilt': `${((i * 37) % 9) - 4}deg` }} onClick={() => onMove(addr)}>
              <span className="dg-chain-addr">{addr}</span>
              <span className="dg-chain-val">{n.label}</span>
              <span className="dg-chain-next">next <code>{n.next || 'null'}</code></span>
              {mark[addr] && <span className="dg-badge-num">{mark[addr]}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  } else {
    body = (
      <div className={cls('dg-tiles', stage.layout === 'row' && 'is-row')}>
        {items.map((it, i) => (
          <button key={it.id} className={cls('dg-tile', mark[it.id] && 'is-done', oracle === it.id && 'is-oracle', flashCls(flash, it.id))} onClick={() => onMove(it.id)}>
            {stage.layout === 'row' && <span className="dg-tile-door" aria-hidden="true" />}
            <span className="dg-tile-val">{it.label}</span>
            {stage.layout === 'row' && <span className="dg-tile-idx">[{i}]</span>}
            {mark[it.id] && <span className="dg-badge-num">{mark[it.id]}</span>}
          </button>
        ))}
      </div>
    );
  }
  const frontier = stage.frontier && stage.rule === 'bfs' ? bfsQueue(stage.graph, stage.start, st.seq.length) : null;
  const showSeq = !(stage.rule === 'set' || stage.rule === 'memo' || (stage.layout === 'graph' && stage.rule === 'exact'));
  return (
    <div className="dg-order">
      {body}
      {extra}
      {frontier && <Strip label="Queue, front first">{frontier.length ? frontier.map((n) => <span key={n} className="dg-chip">{n}</span>) : <em className="dg-dim">empty</em>}</Strip>}
      {showSeq && (
        <Strip label={stage.rule === 'kruskal' ? 'Bridges built' : 'Your order'}>
          {st.seq.length ? st.seq.map((id) => <span key={id} className="dg-chip is-done">{labelOf[id] ?? id}</span>) : <em className="dg-dim">tap to begin</em>}
        </Strip>
      )}
    </div>
  );
}

// ── number input (DP grids) ──
function NumberInput({ onMove, oracle, flash, label = 'Ink it', autoFocus = true }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (autoFocus && window.matchMedia('(pointer: fine)').matches) ref.current?.focus(); }, [autoFocus]);
  useEffect(() => { if (flash && !flash.ok) ref.current?.select(); }, [flash]);
  return (
    <form className="dg-number" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onMove(v); }}>
      <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" placeholder={oracle ? `${oracle}` : '?'} aria-label="Value for this cell" className={flash ? (flash.ok ? 'is-good' : 'is-bad') : ''} />
      <button type="submit" className="dg-btn dg-btn--primary">{label}</button>
    </form>
  );
}

// ── paint: ink every cell the loops strike ──
function PaintView({ stage, st, onMove, oracle, flash }) {
  const [rows, cols] = paintDims(stage);
  const drag = useRef(null);
  const tryCell = (k) => {
    if (!k || st.inked.includes(k) || drag.current?.has(k)) return;
    drag.current?.add(k);
    onMove(k);
  };
  const cellAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]')?.dataset.k;
  const total = paintCells(stage).length;
  return (
    <div className="dg-paint">
      <div
        className="dg-paint-grid"
        style={{ '--rows': rows, '--cols': cols }}
        onPointerDown={(e) => { drag.current = new Set(); tryCell(cellAt(e)); }}
        onPointerMove={(e) => { if (drag.current) tryCell(cellAt(e)); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <span className="dg-paint-corner">{stage.shape === 'twoLoops' ? 'loop' : 'i \\ j'}</span>
        {Array.from({ length: cols }, (_, c) => <span key={`c${c}`} className="dg-paint-head">{c}</span>)}
        {Array.from({ length: rows }, (_, r) => (
          <React.Fragment key={r}>
            <span className="dg-paint-head">{stage.shape === 'twoLoops' ? (r ? 'j' : 'i') : r}</span>
            {Array.from({ length: cols }, (__, c) => {
              const k = `${r},${c}`;
              const on = st.inked.includes(k);
              return <span key={k} data-k={k} role="button" tabIndex={0} aria-label={`cell ${r}, ${c}${on ? ', inked' : ''}`} onKeyDown={(e) => e.key === 'Enter' && onMove(k)} className={cls('dg-paint-cell', on && 'is-on', oracle === k && 'is-oracle', flashCls(flash, k))} />;
            })}
          </React.Fragment>
        ))}
      </div>
      <Strip label="Strikes"><span className="dg-count">{st.inked.length}</span><span className="dg-dim">{st.inked.length === total ? 'every strike inked' : 'tap, or drag across cells'}</span></Strip>
    </div>
  );
}

// ── cleave: halve the wraith ──
function CleaveView({ stage, st, onMove, oracle, flash }) {
  const span = st.hi - st.lo;
  const [pos, setPos] = useState(st.lo + Math.max(1, Math.round(span / 3)));
  useEffect(() => { setPos(st.lo + Math.max(1, Math.round((st.hi - st.lo) / 3))); }, [st.lo, st.hi]);
  const left = pos - st.lo;
  const right = st.hi - pos;
  const bad = flash && !flash.ok;
  return (
    <div className="dg-cleave">
      <div className="dg-ribbon is-overview" style={{ '--n': stage.n }} aria-hidden="true">
        {Array.from({ length: stage.n }, (_, i) => <span key={i} className={cls(i >= st.lo && i < st.hi ? 'is-live' : 'is-gone', i === stage.core && 'is-core')} />)}
      </div>
      <div className={cls('dg-ribbon is-work', bad && 'is-bad')} style={{ '--n': span }}>
        {Array.from({ length: span }, (_, k) => {
          const i = st.lo + k;
          return <span key={i} className={cls(i === stage.core && 'is-core', i < pos ? 'is-l' : 'is-r')} />;
        })}
        {span > 1 && <span className={cls('dg-blade', oracle && Number(oracle) === pos && 'is-oracle')} style={{ left: `${(left / span) * 100}%` }}><Scissors size={16} /></span>}
      </div>
      {span > 1 ? (
        <div className="dg-cleave-ctl">
          <input type="range" min={st.lo + 1} max={st.hi - 1} step={1} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Where to cut" />
          <span className="dg-cleave-split"><b>{left}</b> | <b>{right}</b></span>
          <button className={cls('dg-btn dg-btn--primary', oracle && Number(oracle) === pos && 'is-oracle')} onClick={() => onMove(String(pos))}>Cut here</button>
        </div>
      ) : <p className="dg-center dg-dim">One piece left.</p>}
      <Strip label="Cuts"><span className="dg-count">{st.cuts}</span><span className="dg-dim">{span} piece{span > 1 ? 's' : ''} of {stage.n} remain{span > 1 ? '' : 's'}{oracle && <> · the Oracle says cut at {Number(oracle) - st.lo} | {st.hi - Number(oracle)}</>}</span></Strip>
    </div>
  );
}

// ── ops: stack, queue or LRU shelf ──
function OpsView({ stage, st, onMove, oracle, flash }) {
  const { struct } = stage;
  const cur = stage.script[st.i];
  const call = st.i >= stage.script.length ? null : struct === 'lru' ? cur : 'pop';
  const item = (x, i) => (
    <motion.button
      layout
      key={x}
      initial={{ opacity: 0, y: struct === 'stack' ? -24 : 0, x: struct === 'queue' ? 30 : 0 }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      exit={{ opacity: 0, scale: 0.6 }}
      className={cls('dg-op-item', `is-${struct}`, oracle === x && 'is-oracle', flashCls(flash, x))}
      onClick={() => onMove(x)}
    >
      <span>{x}</span>
      {struct === 'lru' && <i>{i === 0 ? 'newest' : i === st.items.length - 1 ? 'oldest' : ''}</i>}
    </motion.button>
  );
  const tape = (
    <div className="dg-tape">
      {stage.script.map((o, i) => (
        <span key={i} className={cls('dg-token', i < st.i && 'is-done', i === st.i && 'is-now', !Array.isArray(o) || o[0] === 'pop' ? 'is-op' : '')}>
          {Array.isArray(o) ? (o[0] === 'push' ? `${struct === 'queue' ? 'join' : 'push'} ${o[1]}` : struct === 'queue' ? 'board!' : 'pop!') : `use ${o}`}
        </span>
      ))}
    </div>
  );
  return (
    <div className="dg-ops">
      {tape}
      {struct === 'stack' && (
        <div className="dg-pile-wrap">
          <div className="dg-pile">
            <AnimatePresence>{[...st.items].reverse().map((x, i) => item(x, i))}</AnimatePresence>
            {!st.items.length && <em className="dg-dim">empty</em>}
          </div>
          <span className="dg-pile-base" />
        </div>
      )}
      {struct === 'queue' && (
        <div className="dg-line">
          <span className="dg-ferry" aria-hidden="true">⛵︎ ferry</span>
          <div className="dg-line-souls"><AnimatePresence>{st.items.map((x, i) => item(x, i))}</AnimatePresence></div>
          <span className="dg-dim dg-small">back of the line</span>
        </div>
      )}
      {struct === 'lru' && (
        <div className="dg-shelf-wrap">
          {call && <motion.div key={st.i} className="dg-arrival" initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>Needs a slot: <b>{call}</b></motion.div>}
          <div className="dg-shelf" style={{ '--cap': stage.cap }}>
            <AnimatePresence>{st.items.map((x, i) => item(x, i))}</AnimatePresence>
          </div>
        </div>
      )}
      <Strip label={struct === 'queue' ? 'Boarded' : struct === 'lru' ? 'Evicted' : 'Popped'}>
        {st.out.length ? st.out.map((x, i) => <span key={i} className="dg-chip is-done">{x}</span>) : <em className="dg-dim">{call ? (struct === 'lru' ? 'shelf is full: tap an item to evict' : 'tap the one that leaves') : ''}</em>}
      </Strip>
    </div>
  );
}

// ── merge: two sorted runs ──
function MergeView({ stage, st, onMove, oracle, flash }) {
  const run = (vals, at, side) => (
    <div className={cls('dg-run', `is-${side}`)}>
      <span className="dg-run-label">{side === 'L' ? 'Left run' : 'Right run'}</span>
      <AnimatePresence>
        {vals.slice(at).map((v, k) => (
          <motion.button
            layout
            key={`${side}${v}`}
            exit={{ opacity: 0, y: 30 }}
            disabled={k > 0}
            className={cls('dg-card', k === 0 && 'is-front', k === 0 && oracle === side && 'is-oracle', k === 0 && flashCls(flash, side))}
            onClick={() => onMove(side)}
          >{v}</motion.button>
        ))}
      </AnimatePresence>
      {at >= vals.length && <em className="dg-dim">empty</em>}
    </div>
  );
  return (
    <div className="dg-merge">
      <div className="dg-merge-runs">{run(stage.left, st.i, 'L')}{run(stage.right, st.j, 'R')}</div>
      <div className="dg-merge-out" aria-label="merged line">
        {Array.from({ length: stage.left.length + stage.right.length }, (_, i) => (
          <span key={i} className={cls('dg-slot', st.out[i] !== undefined && 'is-on')}>{st.out[i] !== undefined ? <motion.b initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{st.out[i]}</motion.b> : ''}</span>
        ))}
      </div>
    </div>
  );
}

// ── floyd: tortoise and hare ──
function FloydView({ stage, st, onMove, oracle, flash }) {
  const n = stage.labels.length;
  const loopStart = stage.next[n - 1];
  const loopLen = n - loopStart;
  const pos = stage.labels.map((_, i) => {
    if (i < loopStart) return [14 + i * 22, 50];
    const k = i - loopStart;
    const a = Math.PI - (k / loopLen) * Math.PI * 2;
    const R = 13 + loopLen * 3.2;
    const cx = 14 + loopStart * 22 + R;
    return [cx + Math.cos(a) * R, 50 - Math.sin(a) * R];
  });
  const W = Math.max(...pos.map((p) => p[0])) + 14;
  const arrow = (i) => {
    const [x1, y1] = pos[i];
    const [x2, y2] = pos[stage.next[i]];
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const k = 8.5 / d;
    return <path key={`a${i}`} d={`M${x1 + (x2 - x1) * k} ${y1 + (y2 - y1) * k} L${x2 - (x2 - x1) * k} ${y2 - (y2 - y1) * k}`} className="dg-floyd-arrow" markerEnd="url(#dg-farrow)" />;
  };
  return (
    <div className="dg-floyd">
      <svg viewBox={`0 0 ${W} 100`} className="dg-floyd-svg" role="group">
        <defs><marker id="dg-farrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 1 L10 5 L0 9 L3 5 z" fill="#2a1d14" /></marker></defs>
        {stage.labels.map((_, i) => arrow(i))}
        {stage.labels.map((l, i) => {
          const [x, y] = pos[i];
          const a = String(i);
          return (
            <g key={i} className={cls('dg-node', oracle === a && 'is-oracle', flashCls(flash, a), st.met && st.h === i && 'is-done')} onClick={() => onMove(a)} role="button" tabIndex={0} aria-label={`node ${l}`} onKeyDown={(e) => e.key === 'Enter' && onMove(a)}>
              <circle cx={x} cy={y} r="7" />
              <text x={x} y={y + 2}>{l}</text>
            </g>
          );
        })}
        <g className="dg-pawn is-tortoise" style={{ transform: `translate(${pos[st.t][0] - 6}px, ${pos[st.t][1] + 7.5}px)` }}><Turtle width={12} height={12} x={0} y={0} /></g>
        <g className="dg-pawn is-hare" style={{ transform: `translate(${pos[st.h][0] - 6}px, ${pos[st.h][1] - 20}px)` }}><Rabbit width={12} height={12} x={0} y={0} /></g>
      </svg>
      <Strip label="Steps">
        <span className="dg-count">{st.steps}</span>
        <span className="dg-dim">tortoise on {stage.labels[st.t]}, hare on {stage.labels[st.h]}{st.met ? ' · they meet: a loop!' : ''}</span>
      </Strip>
    </div>
  );
}

// ── change: pay from a purse ──
function ChangeView({ stage, st, onMove, oracle, flash }) {
  const best = useMemo(() => fewestCoins(stage.coins, stage.amount)[stage.amount], [stage]);
  return (
    <div className="dg-change">
      <div className="dg-owed"><span className="dg-strip-label">Still owed</span><motion.b key={st.left} initial={{ scale: 1.3 }} animate={{ scale: 1 }}>{st.left}</motion.b></div>
      <div className="dg-purse">
        {stage.coins.map((c) => (
          <button key={c} className={cls('dg-coin', `is-c${stage.coins.indexOf(c)}`, oracle === String(c) && 'is-oracle', flashCls(flash, String(c)))} onClick={() => onMove(String(c))} disabled={!st.left} aria-label={`pay a ${c}`}><span>{c}</span></button>
        ))}
      </div>
      <Strip label="Paid">
        {st.paid.length ? st.paid.map((c, i) => <motion.span key={i} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="dg-coin is-small"><span>{c}</span></motion.span>) : <em className="dg-dim">tap a coin</em>}
        <span className="dg-dim">{st.paid.length} coin{st.paid.length === 1 ? '' : 's'}{!st.left && stage.mode === 'best' ? ` · the fewest possible is ${best}` : ''}</span>
      </Strip>
    </div>
  );
}

// ── swap ──
function SwapView({ stage, st, onMove, oracle, flash }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(...stage.values);
  const k = stage.mode === 'partition' ? st.arr.filter((v) => v < stage.pivot).length : null;
  const tgt = [...st.arr].sort((a, b) => a - b);
  const hintPair = oracle ? oracle.split(',').map(Number) : [];
  const tap = (i) => {
    if (sel === null) { setSel(i); return; }
    if (sel === i) { setSel(null); return; }
    const a = `${Math.min(sel, i)},${Math.max(sel, i)}`;
    setSel(null);
    onMove(a);
  };
  return (
    <div className="dg-swap">
      <div className="dg-bars" style={{ '--n': st.arr.length }}>
        {st.arr.map((v, i) => {
          const home = stage.mode !== 'partition' && tgt[i] === v;
          const side = k !== null ? (i < k ? (v < stage.pivot ? 'ok' : 'bad') : (v >= stage.pivot ? 'ok' : 'bad')) : null;
          return (
            <React.Fragment key={`${v}`}>
              {k !== null && i === k && <div className="dg-split" aria-hidden="true"><span>{stage.pivot}</span></div>}
              <motion.button layout transition={{ type: 'spring', stiffness: 300, damping: 26 }} className={cls('dg-bar', sel === i && 'is-sel', home && 'is-home', side && `is-${side}`, hintPair.includes(i) && 'is-oracle', flash && !flash.ok && flash.action.split(',').map(Number).includes(i) && 'is-bad')} onClick={() => tap(i)} aria-label={`bar ${v} at index ${i}`}>
                <span className="dg-bar-fill" style={{ height: `${22 + (v / max) * 78}%` }} />
                <span className="dg-bar-val">{v}</span>
              </motion.button>
            </React.Fragment>
          );
        })}
      </div>
      <Strip label="Swaps"><span className="dg-count">{st.swaps}</span><span className="dg-dim">{sel !== null ? 'now tap the bar to swap with' : 'tap a bar, then another'}</span></Strip>
    </div>
  );
}

// ── probe ──
function ProbeView({ stage, st, onMove, oracle, flash }) {
  const first = stage.mode === 'first';
  const limit = Math.ceil(Math.log2(stage.values.length + 1));
  const last = st.probes[st.probes.length - 1];
  const say = (i) => {
    if (!st.probes.includes(i)) return null;
    if (first) return stage.values[i] ? 'rotten' : 'sound';
    const v = stage.values[i];
    if (v === stage.target) return 'here!';
    return v < stage.target ? 'higher' : 'lower';
  };
  return (
    <div className={cls('dg-probe', first && 'is-first', stage.values.length > 40 && 'is-dense')}>
      <Strip label={first ? 'Seeking' : 'Seeking'}>
        <span className="dg-chip is-gold">{first ? 'the first rotten one' : stage.target}</span>
        <span className="dg-dim">{st.probes.length} probe{st.probes.length === 1 ? '' : 's'} · a lantern lasts {limit}</span>
      </Strip>
      <div className="dg-ore" style={{ '--n': stage.values.length }}>
        {stage.values.map((v, i) => {
          const shown = st.probes.includes(i);
          const out = first ? (i < st.lo || i > st.hi) : (i < st.lo || i > st.hi);
          const a = String(i);
          const word = say(i);
          return (
            <button key={i} className={cls('dg-ore-tile', shown && 'is-shown', out && 'is-out', st.found === i && 'is-found', first && shown && (v ? 'is-rotten' : 'is-sound'), oracle === a && 'is-oracle', flashCls(flash, a), last === i && 'is-last')} onClick={() => onMove(a)} aria-label={`index ${i}${shown || stage.reveal ? `, value ${v}` : ''}`}>
              <span className="dg-ore-val">{first ? (shown ? (v ? '✗' : '✓') : '') : stage.reveal || shown ? v : '?'}</span>
              {!stage.reveal && !first && <span className="dg-tile-idx">{i}</span>}
              {word && last === i && <span className={cls('dg-say', `is-${word.replace('!', '')}`)}>{word}</span>}
              {i === st.lo && st.found === null && <span className="dg-marker is-lo">lo</span>}
              {i === st.hi && st.found === null && <span className="dg-marker is-hi">hi</span>}
            </button>
          );
        })}
      </div>
      {!first && !stage.reveal && <button className={cls('dg-btn', oracle === 'absent' && 'is-oracle', flashCls(flash, 'absent'))} onClick={() => onMove('absent')}>It is not here</button>}
      {first && st.found !== null && <p className="dg-center dg-gold">The first rotten plank is number {st.found}.</p>}
    </div>
  );
}

// ── bucket ──
function BucketView({ stage, st, onMove, oracle, flash }) {
  const keys = stage.lookups || stage.keys;
  const key = keys[st.i];
  const formula = key === undefined ? '' : stage.hash === 'first' ? `'${key[0]}' = ${key.toLowerCase().charCodeAt(0) - 96} → ${key.toLowerCase().charCodeAt(0) - 96} % ${stage.size}` : `${key} % ${stage.size}`;
  const lastPeek = stage.lookups && st.peeks.length ? { key: stage.lookups[st.i - 1], b: st.peeks[st.peeks.length - 1] } : null;
  const scans = stage.lookups ? stage.lookups.slice(0, st.i).reduce((s, k) => { const at = stage.prefill.indexOf(k); return s + (at < 0 ? stage.prefill.length : at + 1); }, 0) : 0;
  return (
    <div className="dg-bucket">
      <Strip label={stage.lookups ? 'Questions' : 'To file'}>
        {keys.map((k, i) => <span key={`${k}${i}`} className={cls('dg-chip', i < st.i && 'is-done', i === st.i && 'is-gold')}>{k}</span>)}
      </Strip>
      {key !== undefined && (
        <div className="dg-bucket-now">
          <span className="dg-gem">{key}</span>
          <span>hash = {formula} = <b>?</b></span>
          {stage.collide === 'linear' && <span className="dg-dim"> · one key per vault</span>}
        </div>
      )}
      <div className="dg-vaults" style={{ '--n': stage.size }}>
        {st.table.map((b, i) => {
          const a = String(i);
          const peeked = lastPeek && lastPeek.b === i;
          return (
            <button key={i} className={cls('dg-vault', oracle === a && 'is-oracle', flashCls(flash, a), stage.collide === 'linear' && b.length && 'is-full', peeked && 'is-open')} onClick={() => onMove(a)} aria-label={`vault ${i}`}>
              <span className="dg-vault-idx">{ROMAN[i + 1] || i}<small>{i}</small></span>
              <span className="dg-vault-items">{b.map((x) => <span key={x} className={cls('dg-vault-item', peeked && x === lastPeek.key && 'is-hit')}>{x}</span>)}</span>
              {peeked && <span className={cls('dg-vault-verdict', b.includes(lastPeek.key) ? 'is-yes' : 'is-no')}>{b.includes(lastPeek.key) ? <><Check size={13} /> {lastPeek.key} is here</> : <><XIcon size={13} /> no {lastPeek.key}</>}</span>}
            </button>
          );
        })}
      </div>
      {stage.lookups && st.i > 0 && <Strip label="Cost"><span className="dg-dim">You opened <b>{st.i}</b> vault{st.i > 1 ? 's' : ''}. Scanning a list for the same keys: <b>{scans}</b> checks.</span></Strip>}
    </div>
  );
}

// ── bst ──
function BstView({ stage, st, onMove, oracle, flash }) {
  const nodes = Object.keys(st.tree);
  const ghosts = nodes.length ? nodes.flatMap((p) => [`${p}L`, `${p}R`]).filter((p) => st.tree[p] === undefined) : [''];
  const next = stage.inserts[st.i];
  return (
    <div className="dg-bst">
      <Strip label="Seeds">{stage.inserts.map((v, i) => <span key={v} className={cls('dg-chip', i < st.i && 'is-done', i === st.i && 'is-gold')}>{v}</span>)}</Strip>
      <TreeSvg nodes={nodes} ghosts={next !== undefined ? ghosts : []} label={(p) => st.tree[p]} onTap={onMove} oracle={oracle} flash={flash} />
      {next !== undefined && <p className="dg-dim dg-center">Where does <b className="dg-gold">{next}</b> take root? Tap a <b>+</b>.</p>}
    </div>
  );
}

// ── heap ──
function HeapView({ stage, st, onMove, oracle, flash }) {
  const paths = st.heap.map((_, i) => heapPath(i));
  const byPath = Object.fromEntries(paths.map((p, i) => [p, i]));
  return (
    <div className="dg-heap">
      <Strip label="Rite">
        {stage.ops.map((o, i) => <span key={i} className={cls('dg-chip', i < st.op && 'is-done', i === st.op && 'is-gold')}>{o[0]}{o[1] !== undefined ? ` ${o[1]}` : ''}</span>)}
        {st.popped.length > 0 && <span className="dg-dim"> · popped {st.popped.join(', ')}</span>}
      </Strip>
      <TreeSvg
        nodes={paths}
        label={(p) => st.heap[byPath[p]]}
        sub={(p) => `[${byPath[p]}]`}
        onTap={(p) => onMove(String(byPath[p]))}
        hot={st.cur !== null ? heapPath(st.cur) : null}
        oracle={oracle && oracle !== 'settle' ? heapPath(Number(oracle)) : null}
        flash={flash && flash.action !== 'settle' ? { ...flash, action: heapPath(Number(flash.action)) } : null}
      />
      <div className="dg-heap-array">{st.heap.map((v, i) => <span key={i} className={cls('dg-cell', i === st.cur && 'is-hot')}><b>{v}</b><i>{i}</i></span>)}</div>
      <div className="dg-actions">
        <span className="dg-dim">{st.phase === 'up' ? 'Sifting UP: swap with the parent?' : st.phase === 'down' ? 'Sifting DOWN: swap with the smaller child?' : ''}</span>
        <button className={cls('dg-btn', oracle === 'settle' && 'is-oracle', flashCls(flash, 'settle'))} onClick={() => onMove('settle')}>Settled</button>
      </div>
    </div>
  );
}

// ── twoptr ──
function TwoPtrView({ stage, st, onMove, oracle, flash }) {
  const s = stage.values[st.l] + stage.values[st.r];
  return (
    <div className="dg-twoptr">
      <div className="dg-tiles is-row is-hoard">
        {stage.values.map((v, i) => (
          <div key={i} className={cls('dg-tile is-static', (i === st.l || i === st.r) && 'is-gold', (i < st.l || i > st.r) && 'is-out')}>
            <span className="dg-tile-val">{v}</span>
            <span className="dg-tile-idx">[{i}]</span>
            {i === st.l && <motion.span layoutId={`L${stage.target}`} className="dg-marker is-lo">L</motion.span>}
            {i === st.r && <motion.span layoutId={`R${stage.target}`} className="dg-marker is-hi">R</motion.span>}
          </div>
        ))}
      </div>
      <div className="dg-sum"><span>{stage.values[st.l]} + {stage.values[st.r]} = <b>{s}</b></span><span className={cls('dg-sum-vs', s === stage.target ? 'is-eq' : s < stage.target ? 'is-lo' : 'is-hi')}>{s === stage.target ? '=' : s < stage.target ? '<' : '>'} {stage.target}</span></div>
      <div className="dg-actions">
        <button className={cls('dg-btn', oracle === 'L' && 'is-oracle', flashCls(flash, 'L'))} onClick={() => onMove('L')}>L steps right →</button>
        <button className={cls('dg-btn dg-btn--primary', oracle === 'found' && 'is-oracle', flashCls(flash, 'found'))} onClick={() => onMove('found')}>Strike!</button>
        <button className={cls('dg-btn', oracle === 'R' && 'is-oracle', flashCls(flash, 'R'))} onClick={() => onMove('R')}>← R steps left</button>
      </div>
    </div>
  );
}

// ── stack (brackets, postfix) ──
function StackView({ stage, st, onMove, oracle, flash }) {
  const end = st.i >= stage.tokens.length;
  const rpn = stage.mode === 'rpn';
  const t = stage.tokens[st.i];
  const btn = (a, label, primary) => <button key={a} className={cls('dg-btn', primary && 'dg-btn--primary', oracle === a && 'is-oracle', flashCls(flash, a))} onClick={() => onMove(a)}>{label}</button>;
  return (
    <div className="dg-stackgame">
      <div className="dg-tape">
        {stage.tokens.map((x, i) => <span key={i} className={cls('dg-token', i < st.i && 'is-done', i === st.i && 'is-now', (OPENERS[x] || RPN_OPS[x]) && 'is-op')}>{x}</span>)}
        <span className={cls('dg-token is-end', end && 'is-now')}>end</span>
      </div>
      <div className="dg-pile-wrap">
        <div className="dg-pile" aria-label="the stack">
          <AnimatePresence>
            {[...st.stack].reverse().map((x, k) => (
              <motion.span layout key={`${st.stack.length - 1 - k}-${x}`} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, y: -20 }} className={cls('dg-op-item is-stack is-static', k === 0 && 'is-top')}><span>{x}</span></motion.span>
            ))}
          </AnimatePresence>
          {st.stack.length === 0 && <em className="dg-dim">empty</em>}
        </div>
        <span className="dg-pile-base" />
      </div>
      <div className="dg-actions">
        {!end && rpn && [btn('push', `Push ${RPN_OPS[t] ? '' : t}`), btn('pop', `Apply ${RPN_OPS[t] ? t : 'operator'}`)]}
        {!end && !rpn && [btn('push', 'Push'), btn('pop', 'Pop & match'), btn('reject', 'Unbalanced!')]}
        {end && rpn && btn('accept', `Answer: ${st.stack[st.stack.length - 1] ?? '?'}`, true)}
        {end && !rpn && [btn('accept', 'Balanced!', true), btn('reject', 'Unbalanced!')]}
      </div>
    </div>
  );
}

// ── grid (DP) ──
function GridView({ stage, st, onMove, oracle, flash }) {
  const m = useMemo(() => dpModel(stage), [stage]);
  const cells = useMemo(() => dpCells(stage), [stage]);
  const cur = cells[st.k];
  const deps = cur ? m.deps(cur[0], cur[1]).map(([r, c]) => `${r},${c}`) : [];
  const show = (r, c) => {
    if (m.rock?.(r, c)) return '▲';
    if (m.pre(r, c)) return m.value(r, c);
    const v = st.filled[`${r},${c}`];
    return v === undefined ? '' : v;
  };
  return (
    <div className="dg-grid-wrap">
      <div className="dg-grid-scroll">
        <table className="dg-grid">
          {m.colLabels && (
            <thead><tr>{m.rowLabels && <th />}{m.colLabels.map((l, i) => <th key={i}>{l}</th>)}</tr></thead>
          )}
          <tbody>
            {Array.from({ length: m.rows }, (_, r) => (
              <tr key={r}>
                {m.rowLabels && <th>{m.rowLabels[r]}</th>}
                {Array.from({ length: m.cols }, (__, c) => {
                  const k = `${r},${c}`;
                  const isCur = cur && cur[0] === r && cur[1] === c;
                  return (
                    <td key={c} className={cls(m.pre(r, c) && 'is-pre', m.rock?.(r, c) && 'is-rock', isCur && 'is-cur', deps.includes(k) && 'is-dep', m.match?.(r, c) && 'is-match', st.filled[k] !== undefined && 'is-filled', isCur && flash && (flash.ok ? 'is-good' : 'is-bad'))}>
                      {isCur ? '?' : show(r, c)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cur && (
        <div className="dg-grid-input">
          <span className="dg-dim">Cell {m.rowLabels ? `${m.rowLabels[cur[0]] || 'row 0'}` : `row ${cur[0]}`}, {m.colLabels ? m.colLabels[cur[1]] || 'col 0' : `col ${cur[1]}`}. The underlined cells feed it.</span>
          <NumberInput key={st.k} onMove={onMove} oracle={oracle} flash={flash} />
        </div>
      )}
    </div>
  );
}

const VIEWS = {
  order: OrderView, swap: SwapView, probe: ProbeView, bucket: BucketView, bst: BstView, heap: HeapView, twoptr: TwoPtrView,
  stack: StackView, grid: GridView, paint: PaintView, cleave: CleaveView, ops: OpsView, merge: MergeView, floyd: FloydView, change: ChangeView,
};

export default function StageView(props) {
  const V = VIEWS[props.stage.kind];
  return <V {...props} />;
}

// Exported for the hash-table lesson card.
export { hashOf };
