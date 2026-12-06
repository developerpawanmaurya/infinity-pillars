import React, { useEffect, useMemo, useRef, useState } from 'react';
import { orderItems, treeOf } from '../engine/mechanics.js';
import { treeLayout, bfsQueue, dijkstraDist, edgeId, heapPath, dpModel, dpCells, OPENERS, RPN_OPS } from '../engine/algos.js';
import { STRUCTS } from '../data/depths.js';

// One view per stage kind. Each gets { stage, st, onMove, oracle, flash }:
// onMove(action) submits a move, oracle is the move the hint is pointing at
// (or null), and flash = { action, ok, n } marks the last move for a moment.
const cls = (...xs) => xs.filter(Boolean).join(' ');
const flashCls = (flash, a) => (flash && flash.action === a ? (flash.ok ? 'is-good' : 'is-bad') : '');

// ── shared SVG tree ──
function TreeSvg({ nodes, ghosts = [], onTap, mark = {}, hot, oracle, flash, label = (p) => p, sub, small }) {
  const all = [...nodes, ...ghosts];
  const { pos, depth } = treeLayout(all);
  const W = 100;
  const H = Math.max(1, depth) * 22 + (sub ? 24 : 18);
  const xy = (p) => [6 + pos[p][0] * (W - 12), 9 + pos[p][1] * 22];
  return (
    <svg className={cls('dg-tree', small && 'is-small')} viewBox={`0 0 ${W} ${H}`} role="group">
      {all.filter((p) => p !== '').map((p) => {
        const par = p.slice(0, -1);
        if (!all.includes(par)) return null;
        const [x1, y1] = xy(par);
        const [x2, y2] = xy(p);
        return <line key={`e${p}`} x1={x1} y1={y1} x2={x2} y2={y2} className={cls('dg-tree-edge', ghosts.includes(p) && 'is-ghost')} />;
      })}
      {ghosts.map((p) => {
        const [x, y] = xy(p);
        const a = `@${p}`;
        return (
          <g key={`g${p}`} className={cls('dg-node is-ghost', oracle === a && 'is-oracle', flashCls(flash, a))} onClick={() => onTap(a)} role="button" tabIndex={0} aria-label={`empty spot ${p || 'root'}`} onKeyDown={(e) => e.key === 'Enter' && onTap(a)}>
            <circle cx={x} cy={y} r="4.6" />
            <text x={x} y={y + 1.5}>+</text>
          </g>
        );
      })}
      {nodes.map((p) => {
        const [x, y] = xy(p);
        return (
          <g key={`n${p}`} className={cls('dg-node', mark[p] !== undefined && 'is-done', hot === p && 'is-hot', oracle === p && 'is-oracle', flashCls(flash, p))} onClick={() => onTap && onTap(p)} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined} onKeyDown={(e) => onTap && e.key === 'Enter' && onTap(p)}>
            <circle cx={x} cy={y} r="5.4" />
            <text x={x} y={y + 1.6} className={String(label(p)).length > 3 ? 'is-long' : ''}>{label(p)}</text>
            {mark[p] !== undefined && <text x={x + 5.2} y={y - 4.2} className="dg-node-badge">{mark[p]}</text>}
            {sub && <text x={x} y={y + 9.6} className="dg-node-sub">{sub(p)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// ── order ──
function GraphSvg({ stage, st, onMove, oracle, flash }) {
  const g = stage.graph;
  const X = (p) => p[0] * 1.6;
  const Y = (p) => p[1] * 0.9 + 5;
  const mark = Object.fromEntries(st.seq.map((id, i) => [id, i + 1]));
  const dist = stage.rule === 'dijkstra' ? dijkstraDist(g, stage.start, st.seq) : null;
  const kruskal = stage.rule === 'kruskal';
  return (
    <svg className="dg-graph" viewBox="0 0 160 100" role="group">
      <defs>
        <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor" /></marker>
      </defs>
      {g.edges.map((e) => {
        const a = g.nodes[e[0]];
        const b = g.nodes[e[1]];
        const id = edgeId(e);
        const taken = kruskal && st.seq.includes(id);
        // shorten directed edges so the arrow is visible
        const dx = X(b) - X(a);
        const dy = Y(b) - Y(a);
        const len = Math.hypot(dx, dy) || 1;
        const k = g.directed ? 7 / len : 0;
        const mx = (X(a) + X(b)) / 2;
        const my = (Y(a) + Y(b)) / 2;
        return (
          <g key={id} className={cls('dg-edge', taken && 'is-taken', kruskal && 'is-pickable', oracle === id && 'is-oracle', flashCls(flash, id))} onClick={kruskal ? () => onMove(id) : undefined} role={kruskal ? 'button' : undefined} tabIndex={kruskal ? 0 : undefined} aria-label={kruskal ? `edge ${e[0]} to ${e[1]}, cost ${e[2]}` : undefined} onKeyDown={(ev) => kruskal && ev.key === 'Enter' && onMove(id)}>
            <line x1={X(a)} y1={Y(a)} x2={X(b) - dx * k} y2={Y(b) - dy * k} markerEnd={g.directed ? 'url(#dg-arrow)' : undefined} />
            {kruskal && <line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} className="dg-edge-hit" />}
            {e[2] !== undefined && (
              <g className="dg-weight">
                <rect x={mx - 4.5} y={my - 3.6} width="9" height="7.2" rx="2" />
                <text x={mx} y={my + 1.4}>{e[2]}</text>
              </g>
            )}
          </g>
        );
      })}
      {Object.entries(g.nodes).map(([n, p]) => {
        const isNode = !kruskal;
        const inMst = kruskal && st.seq.some((id) => id.split('-').includes(n));
        return (
          <g key={n} className={cls('dg-node', (mark[n] || inMst) && 'is-done', oracle === n && 'is-oracle', flashCls(flash, n), !isNode && 'is-static')} onClick={isNode ? () => onMove(n) : undefined} role={isNode ? 'button' : undefined} tabIndex={isNode ? 0 : undefined} aria-label={isNode ? `node ${n}` : undefined} onKeyDown={(ev) => isNode && ev.key === 'Enter' && onMove(n)}>
            <circle cx={X(p)} cy={Y(p)} r={n.length > 2 ? 7.5 : 5.6} />
            <text x={X(p)} y={Y(p) + 1.6} className={n.length > 2 ? 'is-long' : ''}>{n}</text>
            {mark[n] && <text x={X(p) + 5.6} y={Y(p) - 4.6} className="dg-node-badge">{mark[n]}</text>}
            {dist && (
              <g className={cls('dg-dist', mark[n] && 'is-final')}>
                <rect x={X(p) - 5} y={Y(p) + (p[1] > 80 ? -15.5 : 7.5)} width="10" height="7" rx="3.5" />
                <text x={X(p)} y={Y(p) + (p[1] > 80 ? -10.4 : 12.6)}>{dist[n] === Infinity ? '∞' : dist[n]}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function OrderView({ stage, st, onMove, oracle, flash }) {
  const items = orderItems(stage);
  const mark = Object.fromEntries(st.seq.map((id, i) => [id, i + 1]));
  const labelOf = Object.fromEntries(items.map((x) => [x.id, x.label]));
  let body;
  if (stage.layout === 'graph') body = <GraphSvg stage={stage} st={st} onMove={onMove} oracle={oracle} flash={flash} />;
  else if (stage.layout === 'tree') {
    const t = treeOf(stage);
    body = <TreeSvg nodes={Object.keys(t)} label={(p) => t[p]} onTap={onMove} mark={mark} oracle={oracle} flash={flash} />;
  } else if (stage.layout === 'chain') {
    body = (
      <div className="dg-chain">
        <div className="dg-chain-head">head → <code>{stage.list.head}</code></div>
        <div className="dg-chain-cards">
          {Object.entries(stage.list.nodes).map(([addr, n], i) => (
            <button key={addr} className={cls('dg-chain-card', mark[addr] && 'is-done', oracle === addr && 'is-oracle', flashCls(flash, addr))} style={{ '--tilt': `${((i * 37) % 9) - 4}deg` }} onClick={() => onMove(addr)}>
              <span className="dg-chain-addr">{addr}</span>
              <span className="dg-chain-val">{n.label}</span>
              <span className="dg-chain-next">next: <code>{n.next || 'null'}</code></span>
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
            <span className="dg-tile-val">{it.label}</span>
            {stage.layout === 'row' && <span className="dg-tile-idx">[{i}]</span>}
            {mark[it.id] && <span className="dg-badge-num">{mark[it.id]}</span>}
          </button>
        ))}
      </div>
    );
  }
  const frontier = stage.frontier && stage.rule === 'bfs' ? bfsQueue(stage.graph, stage.start, st.seq.length) : null;
  return (
    <div className="dg-order">
      {body}
      {frontier && <div className="dg-strip"><span className="dg-strip-label">Queue (front → back)</span>{frontier.length ? frontier.map((n) => <span key={n} className="dg-chip">{n}</span>) : <em className="dg-dim">empty</em>}</div>}
      <div className="dg-strip">
        <span className="dg-strip-label">{stage.rule === 'kruskal' ? 'Bridges built' : 'Your order'}</span>
        {st.seq.length ? st.seq.map((id) => <span key={id} className="dg-chip is-done">{labelOf[id] ?? id}</span>) : <em className="dg-dim">tap to begin</em>}
      </div>
    </div>
  );
}

// ── choice ──
function ChoiceView({ stage, onMove, oracle, flash }) {
  return (
    <div className={cls('dg-choices', stage.relics && 'is-relics')}>
      {stage.options.map((o, i) => {
        const a = String(i);
        const s = stage.relics ? STRUCTS[o] : null;
        return (
          <button key={a} className={cls('dg-choice', oracle === a && 'is-oracle', flashCls(flash, a))} onClick={() => onMove(a)}>
            {s ? (<><span className="dg-choice-icon">{s.icon}</span><span>{s.name}</span></>) : (<><span className="dg-choice-key">{String.fromCharCode(65 + i)}</span><span>{o}</span></>)}
          </button>
        );
      })}
    </div>
  );
}

// ── number ──
function NumberInput({ onMove, oracle, flash, label = 'Strike', autoFocus = true }) {
  const [v, setV] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (autoFocus && window.matchMedia('(pointer: fine)').matches) ref.current?.focus(); }, [autoFocus]);
  useEffect(() => { if (flash && !flash.ok) ref.current?.select(); }, [flash]);
  return (
    <form className="dg-number" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onMove(v); }}>
      <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" placeholder={oracle ? `try ${oracle}` : '?'} aria-label="Your answer" className={flash ? (flash.ok ? 'is-good' : 'is-bad') : ''} />
      <button type="submit" className="dg-btn dg-btn--primary">{label}</button>
    </form>
  );
}
const NumberView = (props) => <NumberInput key={props.stage.prompt} {...props} />;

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
              <button className={cls('dg-bar', sel === i && 'is-sel', home && 'is-home', side && `is-${side}`, hintPair.includes(i) && 'is-oracle', flash && !flash.ok && flash.action.split(',').map(Number).includes(i) && 'is-bad')} onClick={() => tap(i)} aria-label={`bar ${v} at index ${i}`}>
                <span className="dg-bar-fill" style={{ height: `${24 + (v / max) * 76}%` }} />
                <span className="dg-bar-val">{v}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <div className="dg-strip">
        <span className="dg-strip-label">Swaps</span><span className="dg-chip">{st.swaps}</span>
        <span className="dg-dim">{sel !== null ? 'Now tap the bar to swap with.' : 'Tap a bar, then another.'}</span>
      </div>
    </div>
  );
}

// ── probe ──
function ProbeView({ stage, st, onMove, oracle, flash }) {
  const limit = Math.ceil(Math.log2(stage.values.length + 1));
  return (
    <div className="dg-probe">
      <div className="dg-strip"><span className="dg-strip-label">Seeking</span><span className="dg-chip is-gold">{stage.target}</span><span className="dg-dim">Probes {st.probes.length} / {limit} lantern charges</span></div>
      <div className="dg-ore" style={{ '--n': stage.values.length }}>
        {stage.values.map((v, i) => {
          const shown = st.probes.includes(i);
          const out = i < st.lo || i > st.hi;
          const a = String(i);
          return (
            <button key={i} className={cls('dg-ore-tile', shown && 'is-shown', out && 'is-out', st.found === i && 'is-found', oracle === a && 'is-oracle', flashCls(flash, a))} onClick={() => onMove(a)} aria-label={`index ${i}${shown ? `, value ${v}` : ''}`}>
              <span className="dg-ore-val">{shown ? v : '?'}</span>
              <span className="dg-tile-idx">{i}</span>
              {i === st.lo && st.found === null && <span className="dg-marker is-lo">lo</span>}
              {i === st.hi && st.found === null && <span className="dg-marker is-hi">hi</span>}
            </button>
          );
        })}
      </div>
      <button className={cls('dg-btn', oracle === 'absent' && 'is-oracle', flashCls(flash, 'absent'))} onClick={() => onMove('absent')}>It is not here</button>
    </div>
  );
}

// ── bucket ──
function BucketView({ stage, st, onMove, oracle, flash }) {
  const key = stage.keys[st.i];
  const formula = key === undefined ? '' : stage.hash === 'first' ? `'${key[0]}' = ${key.toLowerCase().charCodeAt(0) - 96} → ${key.toLowerCase().charCodeAt(0) - 96} % ${stage.size}` : `${key} % ${stage.size}`;
  return (
    <div className="dg-bucket">
      <div className="dg-bucket-queue">
        {stage.keys.map((k, i) => <span key={`${k}${i}`} className={cls('dg-chip', i < st.i && 'is-done', i === st.i && 'is-gold')}>{k}</span>)}
      </div>
      {key !== undefined && <div className="dg-bucket-now"><span className="dg-gem">{key}</span><span>h = {formula} = <b>?</b></span>{stage.collide === 'linear' && <span className="dg-dim"> · one key per slot</span>}</div>}
      <div className="dg-vaults" style={{ '--n': stage.size }}>
        {st.table.map((b, i) => {
          const a = String(i);
          return (
            <button key={i} className={cls('dg-vault', oracle === a && 'is-oracle', flashCls(flash, a), stage.collide === 'linear' && b.length && 'is-full')} onClick={() => onMove(a)} aria-label={`bucket ${i}`}>
              <span className="dg-vault-idx">{i}</span>
              <span className="dg-vault-items">{b.map((x) => <span key={x} className="dg-vault-item">{x}</span>)}</span>
            </button>
          );
        })}
      </div>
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
      <div className="dg-strip"><span className="dg-strip-label">Seeds</span>{stage.inserts.map((v, i) => <span key={v} className={cls('dg-chip', i < st.i && 'is-done', i === st.i && 'is-gold')}>{v}</span>)}</div>
      <TreeSvg nodes={nodes} ghosts={next !== undefined ? ghosts : []} label={(p) => st.tree[p]} onTap={onMove} oracle={oracle} flash={flash} />
      {next !== undefined && <p className="dg-dim dg-center">Where does <b className="dg-gold">{next}</b> go? Tap a <b>+</b>.</p>}
    </div>
  );
}

// ── heap ──
function HeapView({ stage, st, onMove, oracle, flash }) {
  const paths = st.heap.map((_, i) => heapPath(i));
  const byPath = Object.fromEntries(paths.map((p, i) => [p, i]));
  return (
    <div className="dg-heap">
      <div className="dg-strip">
        <span className="dg-strip-label">Ops</span>
        {stage.ops.map((o, i) => <span key={i} className={cls('dg-chip', i < st.op && 'is-done', i === st.op && 'is-gold')}>{o[0]}{o[1] !== undefined ? ` ${o[1]}` : ''}</span>)}
        {st.popped.length > 0 && <><span className="dg-strip-label">Popped</span>{st.popped.map((v, i) => <span key={i} className="dg-chip is-done">{v}</span>)}</>}
      </div>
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
      <div className="dg-tiles is-row">
        {stage.values.map((v, i) => (
          <div key={i} className={cls('dg-tile is-static', (i === st.l || i === st.r) && 'is-gold', (i < st.l || i > st.r) && 'is-out')}>
            <span className="dg-tile-val">{v}</span>
            <span className="dg-tile-idx">[{i}]</span>
            {i === st.l && <span className="dg-marker is-lo">L</span>}
            {i === st.r && <span className="dg-marker is-hi">R</span>}
          </div>
        ))}
      </div>
      <div className="dg-sum"><span>{stage.values[st.l]} + {stage.values[st.r]} = <b>{s}</b></span><span className="dg-dim">target {stage.target}</span></div>
      <div className="dg-actions">
        <button className={cls('dg-btn', oracle === 'L' && 'is-oracle', flashCls(flash, 'L'))} onClick={() => onMove('L')}>Move L →</button>
        <button className={cls('dg-btn dg-btn--primary', oracle === 'found' && 'is-oracle', flashCls(flash, 'found'))} onClick={() => onMove('found')}>Found it!</button>
        <button className={cls('dg-btn', oracle === 'R' && 'is-oracle', flashCls(flash, 'R'))} onClick={() => onMove('R')}>← Move R</button>
      </div>
    </div>
  );
}

// ── stack ──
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
      <div className="dg-stack-wrap">
        <div className="dg-stack" aria-label="the stack">
          {st.stack.length === 0 && <span className="dg-dim">empty</span>}
          {st.stack.map((x, i) => <span key={`${i}-${x}`} className={cls('dg-plate', i === st.stack.length - 1 && 'is-top')}>{x}</span>)}
        </div>
        <span className="dg-stack-label">stack (top ↑)</span>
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
    if (m.rock?.(r, c)) return '🪨';
    if (m.pre(r, c)) return m.value(r, c);
    const v = st.filled[`${r},${c}`];
    return v === undefined ? '' : v;
  };
  return (
    <div className="dg-grid-wrap">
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
                  <td key={c} className={cls(m.pre(r, c) && 'is-pre', isCur && 'is-cur', deps.includes(k) && 'is-dep', m.match?.(r, c) && 'is-match', st.filled[k] !== undefined && 'is-filled', isCur && flash && (flash.ok ? 'is-good' : 'is-bad'))}>
                    {isCur ? '?' : show(r, c)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {cur && (
        <div className="dg-grid-input">
          <span className="dg-dim">Cell {m.rowLabels ? `${m.rowLabels[cur[0]] || 'row 0'}` : `row ${cur[0]}`}, {m.colLabels ? m.colLabels[cur[1]] || 'col 0' : `col ${cur[1]}`}. The glowing cells are what it depends on.</span>
          <NumberInput key={st.k} onMove={onMove} oracle={oracle} flash={flash} label="Fill" />
        </div>
      )}
    </div>
  );
}

const VIEWS = { order: OrderView, choice: ChoiceView, number: NumberView, swap: SwapView, probe: ProbeView, bucket: BucketView, bst: BstView, heap: HeapView, twoptr: TwoPtrView, stack: StackView, grid: GridView };

export default function StageView(props) {
  const V = VIEWS[props.stage.kind];
  return <V {...props} />;
}
