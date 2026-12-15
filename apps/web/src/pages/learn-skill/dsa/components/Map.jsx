import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Star, Swords } from 'lucide-react';
import Foe from './Foe.jsx';
import { RelicGlyph, Candle } from './Glyphs.jsx';
import { DEPTHS, roomXp } from '../data/depths.js';
import { depthOpen, depthCleared, depthStars, depthClearedCount, roomOpen } from '../state/progress.js';
import { ROMAN } from './Room.jsx';

const cls = (...xs) => xs.filter(Boolean).join(' ');

// Left page: the journal's table of contents, one line per depth.
export function DepthRail({ progress, selected, onSelect }) {
  return (
    <nav className="dg-page is-left dg-contents" aria-label="Depths">
      <div className="dg-kicker">Contents</div>
      <h2 className="dg-contents-title">The eleven depths</h2>
      <ol>
        {DEPTHS.map((d) => {
          const open = depthOpen(progress, d);
          const done = depthCleared(progress, d);
          return (
            <li key={d.id}>
              <button className={cls('dg-toc', open ? 'is-open' : 'is-locked', done && 'is-done', selected === d.id && 'is-selected')} style={{ '--dc': d.color }} onClick={() => onSelect(d.id)} aria-current={selected === d.id}>
                <span className="dg-toc-n">{ROMAN[d.n]}</span>
                <span className="dg-toc-text">
                  <span className="dg-toc-name">{d.name}</span>
                  <span className="dg-toc-topic">{d.topic}</span>
                </span>
                <span className="dg-toc-dots" aria-hidden="true" />
                <span className="dg-toc-meta">
                  {!open ? <Lock size={13} /> : done ? <RelicGlyph id={d.relic.id} size={18} className="dg-toc-relic" /> : `${depthClearedCount(progress, d)}/${d.rooms.length}`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="dg-contents-foot">Below the eleventh depth sits The Brute, who has never once been clever.</p>
    </nav>
  );
}

// Right page: the depth's floor plan. Chambers are linked by corridors in the
// order they must be cleared; the guardian's round chamber is always last.
const SPOTS = [[13, 70], [31, 30], [50, 66], [68, 28], [85, 60]];
const SPOTS_6 = [[11, 70], [27, 30], [43, 68], [59, 28], [74, 66], [87, 32]];

function Compass() {
  return (
    <svg className="dg-compass" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="22" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="30" cy="30" r="18" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 2" />
      <path d="M30 4 L34 30 L30 56 L26 30 Z" fill="currentColor" opacity="0.85" />
      <path d="M4 30 L30 26 L56 30 L30 34 Z" fill="none" stroke="currentColor" strokeWidth="0.9" />
      <text x="30" y="3" textAnchor="middle" fontSize="7">N</text>
    </svg>
  );
}

export function DepthMap({ progress, depth, onOpenRoom }) {
  const spots = depth.rooms.length > 5 ? SPOTS_6 : SPOTS;
  const open = depthOpen(progress, depth);
  const current = depth.rooms.find((r) => roomOpen(progress, r) && !progress.rooms[r.id]?.cleared);
  const mspots = depth.rooms.map((_, i) => [i % 2 ? 68 : 32, 7 + (i * 80) / (depth.rooms.length - 1)]);
  const toPath = (pts, sx, sy) => pts.map(([x, y], i) => {
    if (!i) return `M${x * sx} ${y * sy}`;
    const [px, py] = pts[i - 1];
    return `C${((px + x) / 2) * sx} ${py * sy} ${((px + x) / 2) * sx} ${y * sy} ${x * sx} ${y * sy}`;
  }).join(' ');
  return (
    <section className="dg-page is-right dg-depth" style={{ '--dc': depth.color }}>
      <header className="dg-depth-head">
        <div>
          <div className="dg-kicker">Depth {ROMAN[depth.n]} · {depth.topic}</div>
          <h2 className="dg-depth-name">{depth.name}</h2>
          <p className="dg-depth-intro">{depth.intro}</p>
        </div>
        <div className="dg-depth-stats">
          <span className="dg-depth-stars"><Star size={14} /> {depthStars(progress, depth)} of {depth.rooms.length * 3}</span>
          <span className={cls('dg-relic-slot', depthCleared(progress, depth) && 'is-earned')} title={`${depth.relic.name}: ${depth.relic.blurb}`}><RelicGlyph id={depth.relic.id} size={20} /> {depth.relic.name}</span>
        </div>
      </header>
      <div className={cls('dg-plan', !open && 'is-sealed')}>
        <Compass />
        {[['is-wide', toPath(spots, 10, 4.4), '0 0 1000 440'], ['is-narrow', toPath(mspots, 4, 10), '0 0 400 1000']].map(([k, d, vb]) => (
          <svg key={k} className={`dg-corridors ${k}`} viewBox={vb} preserveAspectRatio="none" aria-hidden="true">
            <path d={d} className="dg-corridor-wall" vectorEffect="non-scaling-stroke" />
            <path d={d} className="dg-corridor-floor" vectorEffect="non-scaling-stroke" />
            <path d={d} className="dg-corridor-steps" vectorEffect="non-scaling-stroke" />
          </svg>
        ))}
        {depth.rooms.map((r, i) => {
          const [x, y] = spots[i];
          const ro = roomOpen(progress, r);
          const rec = progress.rooms[r.id];
          const here = current?.id === r.id;
          return (
            <motion.button
              key={r.id}
              className={cls('dg-chamber', r.boss && 'is-boss', ro ? 'is-open' : 'is-locked', rec?.cleared && 'is-cleared', here && 'is-here')}
              style={{ '--x': `${x}%`, '--y': `${y}%`, '--mx': `${mspots[i][0]}%`, '--my': `${mspots[i][1]}%` }}
              onClick={() => ro && onOpenRoom(r.id)}
              disabled={!ro}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.07 }}
              aria-label={`${r.title}${ro ? '' : ' (locked)'}${rec?.cleared ? `, ${rec.stars} stars` : ''}`}
            >
              <span className="dg-chamber-room">
                <span className="dg-chamber-no">{r.boss ? '☩' : ROMAN[i + 1]}</span>
                {ro ? <Foe foe={r.foe} boss={r.boss} mini size={r.boss ? 82 : 64} mood={rec?.cleared ? 'dead' : 'idle'} /> : <Lock size={18} className="dg-chamber-lock" />}
                {rec?.cleared && <span className="dg-chamber-seal" aria-hidden="true">✓</span>}
                {here && <span className="dg-here"><Candle lit /></span>}
              </span>
              <span className="dg-chamber-label">{ro ? r.title : 'Unexplored'}</span>
              <span className="dg-chamber-stars">
                {ro && [0, 1, 2].map((k) => <Star key={k} size={10} className={k < (rec?.stars || 0) ? 'is-on' : ''} />)}
              </span>
            </motion.button>
          );
        })}
        {!open && <div className="dg-sealed-note"><Lock size={16} /> Sealed. Defeat the guardian of the depth above to break the seal.</div>}
      </div>
      {open && current && (
        <div className="dg-next">
          <div>
            <div className="dg-kicker">Next chamber · {roomXp(current)} XP</div>
            <div className="dg-next-title">{current.title}</div>
            <div className="dg-dim">{current.lesson.title}</div>
          </div>
          <button className="dg-btn dg-btn--primary" onClick={() => onOpenRoom(current.id)}><Swords size={16} /> Enter the chamber</button>
        </div>
      )}
      {open && !current && <div className="dg-next"><div><div className="dg-kicker">Depth cleared</div><div className="dg-next-title">Every chamber is quiet.</div><div className="dg-dim">Replay any chamber for more stars.</div></div></div>}
    </section>
  );
}
