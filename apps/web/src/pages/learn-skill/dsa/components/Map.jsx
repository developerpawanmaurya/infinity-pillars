import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Star, Swords, Skull } from 'lucide-react';
import Foe from './Foe.jsx';
import { DEPTHS, roomXp } from '../data/depths.js';
import { depthOpen, depthCleared, depthStars, depthClearedCount, roomOpen } from '../state/progress.js';

const cls = (...xs) => xs.filter(Boolean).join(' ');

// The strata: a cross-section of the dungeon, one band per depth.
export function DepthRail({ progress, selected, onSelect }) {
  return (
    <nav className="dg-rail" aria-label="Depths">
      <div className="dg-rail-surface">☀ The surface</div>
      {DEPTHS.map((d) => {
        const open = depthOpen(progress, d);
        const done = depthCleared(progress, d);
        return (
          <button key={d.id} className={cls('dg-stratum', open ? 'is-open' : 'is-locked', done && 'is-done', selected === d.id && 'is-selected')} style={{ '--dc': d.color }} onClick={() => onSelect(d.id)} aria-current={selected === d.id}>
            <span className="dg-stratum-n">{d.n}</span>
            <span className="dg-stratum-text">
              <span className="dg-stratum-name">{d.name}</span>
              <span className="dg-stratum-topic">{d.topic}</span>
            </span>
            <span className="dg-stratum-meta">
              {!open ? <Lock size={14} /> : done ? <span title={d.relic.name}>{d.relic.icon}</span> : <span className="dg-dim">{depthClearedCount(progress, d)}/{d.rooms.length}</span>}
            </span>
          </button>
        );
      })}
      <div className="dg-rail-core">The Memory Throne waits below</div>
    </nav>
  );
}

// Winding path through a depth's rooms.
const SPOTS = [[12, 70], [31, 28], [50, 68], [68, 26], [86, 62]];
const SPOTS_6 = [[10, 68], [26, 26], [42, 68], [58, 26], [74, 68], [89, 32]];

export function DepthMap({ progress, depth, onOpenRoom }) {
  const spots = depth.rooms.length > 5 ? SPOTS_6 : SPOTS;
  const open = depthOpen(progress, depth);
  const current = depth.rooms.find((r) => roomOpen(progress, r) && !progress.rooms[r.id]?.cleared);
  const mspots = depth.rooms.map((_, i) => [i % 2 ? 70 : 30, 8 + (i * 76) / (depth.rooms.length - 1)]);
  const toPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x * 10} ${y * 4}`).join(' ');
  const path = toPath(depth.rooms.map((_, i) => spots[i]));
  const mpath = toPath(mspots);
  return (
    <section className="dg-depth" style={{ '--dc': depth.color }}>
      <header className="dg-depth-head">
        <div>
          <div className="dg-kicker">Depth {depth.n} · {depth.topic}</div>
          <h2 className="dg-depth-name">{depth.name}</h2>
          <p className="dg-depth-intro">{depth.intro}</p>
        </div>
        <div className="dg-depth-stats">
          <span><Star size={14} /> {depthStars(progress, depth)}/{depth.rooms.length * 3}</span>
          <span className={cls('dg-relic-slot', depthCleared(progress, depth) && 'is-earned')} title={`${depth.relic.name}: ${depth.relic.blurb}`}>{depth.relic.icon} {depth.relic.name}</span>
        </div>
      </header>
      <div className={cls('dg-map', !open && 'is-sealed')}>
        {[['is-wide', path], ['is-narrow', mpath]].map(([k, d]) => (
          <svg key={k} className={`dg-map-path ${k}`} viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
            <path d={d} className="dg-corridor-bg" />
            <path d={d} className="dg-corridor" />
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
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.06 }}
              aria-label={`${r.title}${ro ? '' : ' (locked)'}${rec?.cleared ? `, ${rec.stars} stars` : ''}`}
            >
              {here && <span className="dg-here">▼ you are here</span>}
              <span className="dg-chamber-art">
                {ro ? <Foe foe={r.foe} boss={r.boss} mini size={r.boss ? 78 : 60} mood={rec?.cleared ? 'dead' : 'idle'} /> : <Lock size={20} />}
                {rec?.cleared && <span className="dg-chamber-flag">✓</span>}
              </span>
              <span className="dg-chamber-label">
                {r.boss && <Skull size={12} />} {ro ? r.title : '???'}
              </span>
              <span className="dg-chamber-stars">
                {ro && [0, 1, 2].map((k) => <Star key={k} size={11} className={k < (rec?.stars || 0) ? 'is-on' : ''} />)}
              </span>
            </motion.button>
          );
        })}
        {!open && <div className="dg-sealed-note"><Lock size={16} /> Sealed. Defeat the guardian of the depth above to open it.</div>}
      </div>
      {open && current && (
        <div className="dg-next">
          <div>
            <div className="dg-kicker">Next room · {roomXp(current)} XP</div>
            <div className="dg-next-title">{current.title}</div>
            <div className="dg-dim">{current.lesson.title}</div>
          </div>
          <button className="dg-btn dg-btn--primary" onClick={() => onOpenRoom(current.id)}><Swords size={16} /> Enter the room</button>
        </div>
      )}
    </section>
  );
}
