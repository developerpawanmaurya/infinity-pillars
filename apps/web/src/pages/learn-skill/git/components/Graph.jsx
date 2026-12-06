import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { layoutGraph, layoutRemote } from '../engine/layout.js';

const DX = 96;
const DY = 96;
const PAD_X = 60;
const PAD_TOP = 72;

const py = (n) => PAD_TOP + n.y * DY;

// From a parent (x1,y1) to a child (x2,y2): bend into the child's lane right
// after the parent, then run flat along the lane.
function edgePath(x1, y1, x2, y2, step) {
  if (y1 === y2) return `M${x1} ${y1} L${x2} ${y2} L${x2} ${y2}`;
  const bend = x1 + step * 0.8;
  return `M${x1} ${y1} C${x1 + step * 0.45} ${y1}, ${x1 + step * 0.35} ${y2}, ${bend} ${y2} L${x2} ${y2}`;
}

const trunc = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// The living timeline: commits as glowing nodes on coloured lanes.
export function Timeline({ repo, version, onPick, motionOn = true, compact = false, remote = false, title, empty }) {
  const layout = useMemo(() => (remote ? layoutRemote(repo) : layoutGraph(repo)), [repo, version, remote]); // eslint-disable-line react-hooks/exhaustive-deps
  const wrap = useRef(null);
  const [hover, setHover] = useState(null);
  const headId = remote ? null : repo.headId();
  const headBranch = remote ? null : repo.onBranch();
  const step = compact ? DX * 0.72 : DX;
  const X = (n) => PAD_X + n.x * step;

  const width = Math.max(compact ? 260 : 520, PAD_X * 2 + Math.max(0, (layout?.width || 1) - 1) * step + 40);
  const height = Math.max(compact ? 110 : 190, PAD_TOP + Math.max(1, layout?.height) * DY - 6);

  // Keep the newest commits in view.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const head = layout?.nodes.find((n) => n.id === headId);
    const target = head ? X(head) - el.clientWidth * 0.6 : el.scrollWidth;
    el.scrollTo({ left: Math.max(0, target), behavior: motionOn ? 'smooth' : 'auto' });
  }, [version, layout, headId, motionOn, step]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!layout || !layout.nodes.length) {
    return (
      <div className={`tb-graph is-empty${compact ? ' is-compact' : ''}`}>
        {title && <div className="tb-graph-title">{title}</div>}
        <div className="tb-graph-empty">{empty || 'No commits yet. History starts with your first commit.'}</div>
      </div>
    );
  }
  const T = motionOn ? { type: 'spring', stiffness: 170, damping: 22 } : { duration: 0 };
  const lanes = [...new Set(layout.nodes.filter((n) => !n.ghost).map((n) => n.y))];
  const laneColor = (y) => layout.nodes.find((n) => n.y === y && !n.ghost)?.color || '#334';

  return (
    <div className={`tb-graph${compact ? ' is-compact' : ''}`}>
      {title && <div className="tb-graph-title">{title}</div>}
      <div className="tb-graph-scroll" ref={wrap}>
        <svg width={width} height={height} className="tb-graph-svg" role="img" aria-label="Commit timeline">
          <defs>
            <filter id="tbglow" filterUnits="userSpaceOnUse" x="-200" y="-200" width={width + 400} height={height + 400}>
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {lanes.map((y) => (
            <line key={`lane-${y}`} x1={0} x2={width} y1={PAD_TOP + y * DY} y2={PAD_TOP + y * DY} stroke={laneColor(y)} strokeOpacity="0.08" strokeWidth="18" strokeLinecap="round" />
          ))}
          <g>
            <AnimatePresence initial={false}>
              {layout.edges.map((e) => {
                const d = edgePath(X(e.from), py(e.from), X(e.to), py(e.to), step);
                return (
                  <motion.path
                    key={e.id}
                    d={d}
                    initial={motionOn ? { pathLength: 0, opacity: 0 } : false}
                    animate={{ d, pathLength: 1, opacity: e.ghost ? 0.35 : 0.95 }}
                    exit={{ opacity: 0 }}
                    transition={T}
                    fill="none"
                    stroke={e.color}
                    strokeWidth={e.ghost ? 2 : 3}
                    strokeDasharray={e.ghost ? '5 6' : undefined}
                    filter={e.ghost ? undefined : 'url(#tbglow)'}
                  />
                );
              })}
            </AnimatePresence>
          </g>
          <AnimatePresence initial={false}>
            {layout.nodes.map((n) => {
              const isHead = n.id === headId;
              const labels = layout.labels[n.id] || [];
              const cx = X(n); const cy = py(n);
              return (
                <motion.g
                  key={n.id}
                  className={`tb-node${n.ghost ? ' is-ghost' : ''}${isHead ? ' is-head' : ''}`}
                  initial={motionOn ? { x: cx, y: cy, scale: 0, opacity: 0 } : false}
                  animate={{ x: cx, y: cy, scale: 1, opacity: n.ghost ? 0.5 : 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={T}
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover((h) => (h?.id === n.id ? null : h))}
                  onClick={() => onPick?.(n.id)}
                  style={{ cursor: onPick ? 'pointer' : 'default' }}
                >
                  {isHead && <circle r="22" fill="none" stroke={n.color} strokeWidth="2" className="tb-head-ring" />}
                  <circle r="13" fill="#0A0F22" stroke={n.color} strokeWidth="3" strokeDasharray={n.ghost ? '4 4' : undefined} filter={n.ghost ? undefined : 'url(#tbglow)'} />
                  <circle r={n.parents.length > 1 ? 6 : 4.5} fill={n.color} opacity={n.ghost ? 0.5 : 1} />
                  {n.parents.length > 1 && <circle r="9" fill="none" stroke={n.color} strokeWidth="1.2" opacity="0.7" />}
                  <text y="31" textAnchor="middle" className="tb-node-id">{n.id}</text>
                  {!compact && <text y="45" textAnchor="middle" className="tb-node-msg">{trunc(n.msg, 14)}</text>}
                  {labels.map((l, i) => {
                    const isCur = (l.kind === 'branch' && l.name === headBranch) || (l.kind === 'head');
                    const text = l.kind === 'tag' ? `⌂ ${l.name}` : isCur ? `${l.name === 'HEAD' ? 'HEAD' : `HEAD → ${l.name}`}` : l.name;
                    const w = Math.max(34, text.length * 7 + 14);
                    const y = -26 - i * 20;
                    return (
                      <g key={`${l.kind}-${l.name}`} transform={`translate(0 ${y})`} className={`tb-ref tb-ref--${l.kind}${isCur ? ' is-current' : ''}`} onClick={(ev) => { ev.stopPropagation(); onPick?.(l.name === 'HEAD' ? 'HEAD' : l.name); }}>
                        <rect x={-w / 2} y={-10} width={w} height={18} rx={l.kind === 'tag' ? 3 : 9} fill={l.kind === 'remote' ? 'transparent' : l.kind === 'tag' ? '#2b220c' : isCur ? n.color : '#101834'} stroke={l.kind === 'tag' ? '#FFC24F' : n.color} strokeWidth="1.4" strokeDasharray={l.kind === 'remote' ? '3 3' : undefined} />
                        <text y="3" textAnchor="middle" fill={isCur ? '#05070f' : l.kind === 'tag' ? '#FFC24F' : n.color}>{text}</text>
                      </g>
                    );
                  })}
                </motion.g>
              );
            })}
          </AnimatePresence>
        </svg>
      </div>
      <AnimatePresence>
        {hover && (
          <motion.div className="tb-graph-tip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="tb-mono" style={{ color: hover.color }}>{hover.id}</span>
            {hover.ghost && <span className="tb-ghost-tag">unreachable · in the reflog</span>}
            <div className="tb-graph-tip-msg">{hover.full}</div>
            <div className="tb-dim">by {hover.author}{hover.parents.length > 1 ? ' · merge commit' : ''}{onPick ? ' · click to paste the id' : ''}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
