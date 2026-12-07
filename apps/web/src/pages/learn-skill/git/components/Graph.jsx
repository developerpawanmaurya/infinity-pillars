import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { layoutGraph, layoutRemote } from '../engine/layout.js';
import { commitActions, refActions, dropActions } from '../engine/actions.js';
import { ActionMenu } from './ActionMenu.jsx';

// The live transit map. Commits are stations, branches are lines, merges are
// interchanges and the "you are here" train is HEAD. Stations and line signs
// are hands-on: tap one for its moves, drag a sign onto another stop to move
// trains, merge or re-route lines. Every move writes a real Git command.

const INK = '#16171B';
const PAPER = '#FBF8F1';
const trunc = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// A 45° transit-map edge. Branching edges bend right after the parent;
// merge edges run along their own line and bend in just before the merge.
function edgePath(x1, y1, x2, y2, merge) {
  if (y1 === y2) return `M${x1} ${y1} L${x1} ${y1} L${x2} ${y2} L${x2} ${y2}`;
  const dx = x2 - x1;
  const dy = Math.abs(y2 - y1);
  const run = Math.min(dy, dx * 0.78);
  const lead = Math.max(0, dx * 0.12);
  if (merge) return `M${x1} ${y1} L${x2 - lead - run} ${y1} L${x2 - lead} ${y2} L${x2} ${y2}`;
  return `M${x1} ${y1} L${x1 + lead} ${y1} L${x1 + lead + run} ${y2} L${x2} ${y2}`;
}

function signText(l, headBranch) {
  if (l.kind === 'head') return 'HEAD';
  if (l.kind === 'tag') return l.name;
  return l.name;
}
const signWidth = (t, kind) => Math.max(36, t.length * 7.1 + (kind === 'tag' ? 26 : 18));

export function Timeline({ repo, version, motionOn = true, compact = false, remote = false, plan = false, title, empty, onRun, pulse, dense = false }) {
  const layout = useMemo(() => (plan ? layoutGraph(repo, { ghosts: false }) : remote ? layoutRemote(repo) : layoutGraph(repo)), [repo, version, remote, plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef(null);
  const wrap = useRef(null);
  const [hover, setHover] = useState(null);
  const [menu, setMenu] = useState(null);
  const [drag, setDrag] = useState(null);
  const interactive = !!onRun && !remote && !plan;
  const headId = remote || plan ? (plan ? repo.headId() : null) : repo.headId();
  const headBranch = remote ? null : repo.onBranch();
  const small = compact || plan;
  const DX = small ? 84 : dense ? 120 : 150;
  const DY = small ? 58 : 92;
  const PAD_X = small ? 46 : 92;
  const stack = layout ? Math.max(1, ...layout.nodes.filter((n) => n.y === 0).map((n) => (layout.labels[n.id] || []).length)) : 1;
  const PAD_TOP = small ? 22 + stack * 20 : 30 + stack * 25;
  const X = (n) => PAD_X + n.x * DX;
  const Y = (n) => PAD_TOP + n.y * DY;

  const width = Math.max(small ? 240 : 520, PAD_X * 2 + Math.max(0, (layout?.width || 1) - 1) * DX + 30);
  const height = Math.max(small ? 96 : 200, PAD_TOP + Math.max(1, layout?.height || 1) * DY - (small ? 8 : 14));

  // Keep HEAD in view.
  useEffect(() => {
    const el = wrap.current;
    if (!el || !layout) return;
    const head = layout.nodes.find((n) => n.id === headId);
    const target = head ? X(head) - el.clientWidth * 0.62 : el.scrollWidth;
    el.scrollTo({ left: Math.max(0, target), behavior: motionOn ? 'smooth' : 'auto' });
  }, [version, layout, headId, motionOn]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setMenu(null); }, [version]);

  const at = (clientX, clientY) => {
    const r = box.current.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };

  const openMenu = useCallback((src, clientX, clientY) => {
    if (!interactive) return;
    const items = src.kind === 'commit' ? commitActions(repo, src.id) : refActions(repo, src);
    if (!items.length) return;
    const title = src.kind === 'commit' ? `Stop ${src.id}` : src.kind === 'remote' ? `${src.name} (origin's copy)` : src.kind === 'tag' ? `Tag ${src.name}` : src.kind === 'head' ? 'Detached train' : `${src.name} line${src.name === headBranch ? ' · you are on it' : ''}`;
    setMenu({ ...at(clientX, clientY), title, items });
  }, [repo, interactive, headBranch]);

  const targetAt = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    const t = el?.closest?.('[data-drop]');
    if (!t || !box.current.contains(t)) return null;
    return { kind: t.dataset.kind, id: t.dataset.id, name: t.dataset.name, key: t.dataset.drop };
  };

  // Press on a station or sign: a short press opens its menu, a drag carries it.
  const press = (e, src) => {
    if (!interactive || e.button > 0) return;
    e.stopPropagation();
    const sx = e.clientX; const sy = e.clientY;
    let moved = false;
    let over = null;
    const label = src.kind === 'commit' ? src.id : src.name;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return;
      moved = true;
      over = targetAt(ev.clientX, ev.clientY);
      setDrag({ src, label, x: ev.clientX, y: ev.clientY, over: over?.key || null });
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDrag(null);
      if (!moved) { openMenu(src, ev.clientX, ev.clientY); return; }
      const dst = targetAt(ev.clientX, ev.clientY);
      if (!dst || dst.key === (src.kind === 'commit' ? `c-${src.id}` : `r-${src.kind}-${src.name}`)) return;
      const items = dropActions(repo, src, dst);
      const p = at(ev.clientX, ev.clientY);
      if (!items.length) { setMenu({ ...p, title: 'No move here', items: [], empty: `Nothing Git can do by dropping ${label} there.` }); return; }
      setMenu({ ...p, title: `${label} → ${dst.kind === 'commit' ? dst.id : dst.name}`, items });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  if (!layout || !layout.nodes.length) {
    return (
      <div className={`tm-map is-empty${small ? ' is-small' : ''}${plan ? ' is-plan' : ''}`} ref={box}>
        {title && <div className="tm-map-title">{title}</div>}
        <div className="tm-map-empty">
          <svg width="120" height="28" viewBox="0 0 120 28" aria-hidden="true"><path d="M6 14 H114" stroke="#C9C1B1" strokeWidth="6" strokeDasharray="2 10" strokeLinecap="round" /></svg>
          <span>{empty || 'No stations yet. The line opens with your first commit.'}</span>
        </div>
      </div>
    );
  }

  const T = motionOn ? { type: 'spring', stiffness: 160, damping: 22 } : { duration: 0 };
  const lineW = plan ? 6 : small ? 7 : 10;
  const headNode = layout.nodes.find((n) => n.id === headId);
  const conflicted = !remote && !plan && Object.keys(repo.s.conflicts).length > 0;

  return (
    <div className={`tm-map${small ? ' is-small' : ''}${plan ? ' is-plan' : ''}${remote ? ' is-remote' : ''}${conflicted ? ' is-alarm' : ''}${drag ? ' is-dragging' : ''}`} ref={box}>
      {title && <div className="tm-map-title">{title}</div>}
      <div className="tm-map-scroll" ref={wrap} onScroll={() => menu && setMenu(null)}>
        <svg width={width} height={height} className="tm-map-svg" role="img" aria-label={plan ? 'Planned network' : 'Commit map'}>
          {/* lines */}
          <g>
            <AnimatePresence initial={false}>
              {layout.edges.map((e) => {
                const d = edgePath(X(e.from), Y(e.from), X(e.to), Y(e.to), e.merge);
                return (
                  <motion.path
                    key={e.id}
                    d={d}
                    initial={motionOn ? { pathLength: 0, opacity: 0 } : false}
                    animate={{ d, pathLength: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={T}
                    fill="none"
                    stroke={e.color}
                    strokeOpacity={plan ? 0.55 : 1}
                    strokeWidth={e.ghost ? Math.max(3, lineW * 0.4) : lineW}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={e.ghost ? '1 9' : undefined}
                  />
                );
              })}
            </AnimatePresence>
          </g>

          {/* stations */}
          <AnimatePresence initial={false}>
            {layout.nodes.map((n) => {
              const isHead = n.id === headId;
              const cx = X(n); const cy = Y(n);
              const merge = n.parents.length > 1;
              const r = small ? (merge ? 8 : 6) : merge ? 12 : 9;
              const over = drag?.over === `c-${n.id}`;
              return (
                <motion.g
                  key={n.id}
                  className={`tm-stop${n.ghost ? ' is-ghost' : ''}${isHead ? ' is-head' : ''}${over ? ' is-over' : ''}`}
                  initial={motionOn ? { x: cx, y: cy, scale: 0 } : false}
                  animate={{ x: cx, y: cy, scale: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={T}
                  data-drop={`c-${n.id}`}
                  data-kind="commit"
                  data-id={n.id}
                  onPointerDown={(e) => press(e, { kind: 'commit', id: n.id })}
                  onMouseEnter={() => !small && setHover(n)}
                  onMouseLeave={() => setHover((h) => (h?.id === n.id ? null : h))}
                  style={{ touchAction: interactive ? 'none' : undefined }}
                >
                  {interactive && <circle r={r + 12} fill="transparent" />}
                  {over && <circle r={r + 9} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 4" className="tm-spin" />}
                  {merge && !small ? (
                    <rect x={-r - 3} y={-r} width={(r + 3) * 2} height={r * 2} rx={r} fill={PAPER} stroke={n.ghost ? n.color : INK} strokeWidth="3.5" strokeDasharray={n.ghost ? '3 3' : undefined} />
                  ) : (
                    <circle r={r} fill={plan ? PAPER : n.ghost ? PAPER : PAPER} stroke={n.ghost ? n.color : plan ? n.color : INK} strokeWidth={small ? 2.5 : 3.2} strokeDasharray={n.ghost ? '2.5 3' : undefined} />
                  )}
                  {!small && <text y={r + 16} textAnchor="middle" className="tm-stop-name">{trunc(n.msg, dense ? 15 : 20)}</text>}
                  {!small && <text y={r + 29} textAnchor="middle" className="tm-stop-id">{n.ghost ? `${n.id} · closed` : n.id}</text>}
                  {plan && <text y={r + 13} textAnchor="middle" className="tm-stop-name is-plan">{trunc(n.msg, 13)}</text>}
                </motion.g>
              );
            })}
          </AnimatePresence>

          {/* you are here */}
          {headNode && !remote && (
            <motion.g className="tm-here" initial={false} animate={{ x: X(headNode), y: Y(headNode) }} transition={motionOn ? { type: 'spring', stiffness: 120, damping: 16 } : { duration: 0 }} pointerEvents="none">
              {!plan && <circle r={small ? 11 : 19} className="tm-here-pulse" />}
              <circle r={small ? 4 : 5.5} fill={conflicted ? '#DB3026' : INK} />
            </motion.g>
          )}
          {pulse && headNode && !plan && !remote && (
            <motion.circle key={pulse.n} cx={X(headNode)} cy={Y(headNode)} fill="none" stroke={pulse.kind === 'conflict' ? '#DB3026' : INK} strokeWidth="3" initial={{ r: 10, opacity: 0.9 }} animate={{ r: 56, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} pointerEvents="none" />
          )}

          {/* signs */}
          {layout.nodes.map((n) => {
            const labels = (layout.labels[n.id] || []);
            return labels.map((l, i) => {
              const isCur = !plan && ((l.kind === 'branch' && l.name === headBranch) || l.kind === 'head');
              const text = signText(l, headBranch);
              const w = signWidth(text, l.kind) + (isCur ? 16 : 0);
              const h = small ? 17 : 21;
              const y = (small ? -14 : -22) - h - i * (h + 4);
              const key = `r-${l.kind}-${l.name}`;
              const over = drag?.over === key;
              const fill = l.kind === 'remote' ? PAPER : l.kind === 'tag' ? '#F6D35B' : isCur || l.kind === 'head' ? INK : n.ghost ? '#8D877B' : n.color;
              const fg = l.kind === 'remote' ? n.color : l.kind === 'tag' ? INK : '#fff';
              return (
                <motion.g
                  key={`${n.id}-${key}`}
                  className={`tm-sign tm-sign--${l.kind}${isCur ? ' is-current' : ''}${over ? ' is-over' : ''}${drag?.src && drag.src.kind !== 'commit' && `r-${drag.src.kind}-${drag.src.name}` === key ? ' is-lifted' : ''}`}
                  initial={motionOn ? { x: X(n), y: Y(n) + y + 10, opacity: 0 } : false}
                  animate={{ x: X(n), y: Y(n) + y, opacity: 1 }}
                  transition={T}
                  data-drop={key}
                  data-kind={l.kind}
                  data-name={l.name}
                  onPointerDown={(e) => press(e, { kind: l.kind, name: l.name })}
                  style={{ touchAction: interactive ? 'none' : undefined }}
                >
                  <line x1="0" x2="0" y1={h} y2={(small ? 14 : 22) + i * (h + 4) - 6} stroke={INK} strokeWidth="1.5" strokeOpacity={plan ? 0.35 : 0.7} />
                  {l.kind === 'tag' ? (
                    <path d={`M${-w / 2} 0 H${w / 2 - 7} L${w / 2} ${h / 2} L${w / 2 - 7} ${h} H${-w / 2} Z`} fill={fill} stroke={INK} strokeWidth="1.5" />
                  ) : (
                    <rect x={-w / 2} y={0} width={w} height={h} rx={l.kind === 'remote' ? 3 : 4} fill={plan ? PAPER : fill} stroke={plan ? n.color : l.kind === 'remote' ? n.color : INK} strokeWidth={plan || l.kind === 'remote' ? 2 : 1.5} strokeDasharray={l.kind === 'remote' ? '4 3' : undefined} />
                  )}
                  {isCur && (
                    <g transform={`translate(${-w / 2 + 11} ${h / 2})`} aria-hidden="true">
                      <rect x="-6" y="-5" width="12" height="9" rx="2.5" fill="#fff" />
                      <rect x="-4" y="-3" width="3" height="3" fill={INK} /><rect x="1" y="-3" width="3" height="3" fill={INK} />
                    </g>
                  )}
                  <text x={isCur ? 8 : l.kind === 'tag' ? -3 : 0} y={h / 2 + 4} textAnchor="middle" className="tm-sign-text" fill={plan ? n.color : fg}>{text}</text>
                </motion.g>
              );
            });
          })}
        </svg>
      </div>

      <AnimatePresence>
        {hover && !menu && !drag && (
          <motion.div className="tm-tip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="tm-tip-id" style={{ background: hover.ghost ? '#8D877B' : hover.color }}>{hover.id}</span>
            <div className="tm-tip-msg">{hover.full}</div>
            <div className="tm-tip-meta">by {hover.author}{hover.parents.length > 1 ? ' · interchange (merge commit)' : ''}{hover.ghost ? ' · closed: only the reflog remembers it' : ''}</div>
            {interactive && <div className="tm-tip-meta">Tap for moves · drag onto your train</div>}
          </motion.div>
        )}
      </AnimatePresence>

      {menu && (
        <ActionMenu
          x={menu.x}
          y={menu.y}
          bounds={box.current?.getBoundingClientRect()}
          title={menu.title}
          items={menu.items}
          empty={menu.empty}
          onClose={() => setMenu(null)}
          onPick={(cmd) => { setMenu(null); onRun(cmd); }}
        />
      )}
      {drag && (
        <div className="tm-drag-chip" style={{ left: drag.x, top: drag.y }}>{drag.label}</div>
      )}
    </div>
  );
}
