import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Play, Check, ChevronRight, Zap } from 'lucide-react';
import { DECKS } from '../data/decks.js';
import { deckOpen, deckRestored, deckSolved, deckStars, missionOpen } from '../state/progress.js';
import { Stars } from './Bits.jsx';

// Where each deck sits inside the hull (viewBox 1200 x 520).
const ROOMS = {
  d7: { x: 190, y: 190, w: 140, h: 70 },
  d6: { x: 190, y: 268, w: 140, h: 70 },
  d1: { x: 342, y: 182, w: 160, h: 78 },
  d3: { x: 342, y: 268, w: 160, h: 78 },
  d2: { x: 514, y: 182, w: 118, h: 78 },
  d4: { x: 644, y: 182, w: 118, h: 78 },
  d8: { x: 514, y: 268, w: 248, h: 78 },
  d9: { x: 776, y: 200, w: 170, h: 128 },
  d5: { x: 560, y: 92, w: 150, h: 56 },
  d10: { x: 1030, y: 74, w: 120, h: 56 },
};

export function ShipMap({ progress, selected, onSelect, motionOn }) {
  const restored = (d) => deckRestored(progress, d);
  const reactor = restored(DECKS[5]);
  const beacon = restored(DECKS[9]);
  const lit = DECKS.filter(restored).length;
  return (
    <div className={`gh-ship${motionOn ? ' is-moving' : ''}`}>
      <svg viewBox="-40 50 1240 340" className="gh-ship-svg" role="img" aria-label={`The ISV Halcyon, ${lit} of 10 systems restored`}>
        <defs>
          <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B2638" />
            <stop offset="50%" stopColor="#111A28" />
            <stop offset="100%" stopColor="#0A111C" />
          </linearGradient>
          <linearGradient id="flame" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="35%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <pattern id="plates" width="40" height="22" patternUnits="userSpaceOnUse"><path d="M0 0H40M0 0V22" stroke="#22324A" strokeWidth="1" /></pattern>
        </defs>

        {/* engine flame */}
        <g className={`gh-flame${reactor ? ' is-on' : ''}`}>
          <path d="M90 225 L-40 205 L-40 315 L90 295 Z" fill="url(#flame)" opacity={reactor ? 0.9 : 0} />
          <path d="M90 240 L10 232 L10 288 L90 280 Z" fill="#F0F9FF" opacity={reactor ? 0.7 : 0} />
        </g>
        {/* engine block */}
        <path d="M95 200 L160 182 L160 338 L95 320 Z" fill="#162133" stroke="#2B3D58" strokeWidth="2" />
        <rect x="80" y="218" width="18" height="84" rx="4" fill="#0B121D" stroke="#2B3D58" />
        {/* hull */}
        <path d="M160 168 L820 148 Q1010 158 1125 262 Q1010 366 820 376 L160 356 Q140 262 160 168 Z" fill="url(#hull)" stroke="#2F4766" strokeWidth="2.5" />
        <path d="M160 168 L820 148 Q1010 158 1125 262 Q1010 366 820 376 L160 356 Q140 262 160 168 Z" fill="url(#plates)" opacity="0.5" />
        {/* dorsal comms mast */}
        <path d="M610 150 L620 120 L650 120 L660 150 Z" fill="#162133" stroke="#2F4766" />
        {/* tether to beacon */}
        <path d="M1000 175 C1040 150 1060 140 1080 132" stroke={beacon ? '#F43F5E' : '#2F4766'} strokeWidth="1.5" strokeDasharray="5 6" fill="none" className="gh-tether" />
        {beacon && motionOn && [0, 1, 2].map((i) => <circle key={i} cx="1090" cy="102" r="20" fill="none" stroke="#F43F5E" className="gh-pulse" style={{ animationDelay: `${i * 0.9}s` }} />)}
        {/* nose windows */}
        {[0, 1, 2].map((i) => <rect key={i} x={1000 + i * 26} y={236 + i * 4} width="18" height={48 - i * 8} rx="5" fill={restored(DECKS[8]) ? '#FDE68A' : '#0B1424'} opacity={restored(DECKS[8]) ? 0.85 : 1} stroke="#2F4766" />)}

        {DECKS.map((d) => {
          const r = ROOMS[d.id];
          const open = deckOpen(progress, d);
          const done = restored(d);
          const sel = selected === d.id;
          const solved = deckSolved(progress, d);
          const current = open && !done;
          return (
            <g
              key={d.id}
              className={`gh-room${open ? ' is-open' : ' is-locked'}${done ? ' is-done' : ''}${current ? ' is-current' : ''}${sel ? ' is-sel' : ''}`}
              style={{ '--dc': d.color }}
              onClick={() => onSelect(d.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(d.id); } }}
              aria-label={`Deck ${d.n}, ${d.name}: ${done ? 'online' : open ? 'offline' : 'locked'}`}
            >
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="8" className="gh-room-box" filter={done ? 'url(#glow)' : undefined} />
              <rect x={r.x + 6} y={r.y + r.h - 9} width={r.w - 12} height="4" rx="2" className="gh-room-track" />
              <rect x={r.x + 6} y={r.y + r.h - 9} width={((r.w - 12) * solved) / d.missions.length} height="4" rx="2" className="gh-room-fill" />
              <text x={r.x + 10} y={r.y + 20} className="gh-room-n">DECK {d.n}</text>
              <text x={r.x + 10} y={r.y + 40} className="gh-room-name">{d.name}</text>
              <text x={r.x + 10} y={r.y + 56} className="gh-room-state">{done ? `● ${d.system} online` : open ? `○ ${d.system} offline` : '🔒 sealed'}</text>
            </g>
          );
        })}
      </svg>
      <div className="gh-ship-legend">
        <span><i className="is-done" /> online</span>
        <span><i className="is-current" /> offline, open</span>
        <span><i className="is-locked" /> sealed</span>
      </div>
    </div>
  );
}

export function DeckPanel({ progress, deckId, onOpen }) {
  const d = DECKS.find((x) => x.id === deckId) || DECKS[0];
  const open = deckOpen(progress, d);
  const done = deckRestored(progress, d);
  const next = d.missions.find((m) => missionOpen(progress, m) && !progress.missions[m.id]?.solved);
  return (
    <motion.aside key={d.id} className="gh-deck-panel" style={{ '--dc': d.color }} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
      <div className="gh-kicker">Deck {d.n} · restores {d.system.toLowerCase()}</div>
      <h2 className="gh-deck-title">{d.name}</h2>
      <p className="gh-dim">{d.blurb}</p>
      <div className="gh-deck-meta">
        <span className={`gh-chip ${done ? 'is-ok' : open ? 'is-warn' : ''}`}>{done ? <><Zap size={12} /> {d.system} online</> : open ? `${d.system} offline` : <><Lock size={12} /> Sealed</>}</span>
        <span className="gh-dim gh-small">★ {deckStars(progress, d)}/{d.missions.length * 3}</span>
      </div>
      {!open && <p className="gh-small gh-dim">Restore deck {d.n - 1} ({DECKS[d.n - 2].system.toLowerCase()}) to unseal this one.</p>}
      <ol className="gh-mission-list">
        {d.missions.map((m) => {
          const mo = missionOpen(progress, m);
          const st = progress.missions[m.id];
          return (
            <li key={m.id}>
              <button className={`gh-mission-row${st?.solved ? ' is-done' : ''}${mo ? '' : ' is-locked'}${m.big ? ' is-big' : ''}`} disabled={!mo} onClick={() => onOpen(m.id)}>
                <span className="gh-mission-id">{m.id}</span>
                <span className="gh-mission-name">{m.title}{m.big && <em> · system restore</em>}</span>
                <span className="gh-mission-end">
                  {st?.solved ? <Stars n={st.stars} size={12} /> : mo ? <ChevronRight size={16} /> : <Lock size={13} />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {next && (
        <button className="gh-btn gh-btn--go" onClick={() => onOpen(next.id)}>
          <Play size={15} /> {progress.missions[d.missions[0].id]?.solved ? 'Continue' : 'Start'}: {next.title}
        </button>
      )}
      {done && !next && <div className="gh-small gh-ok"><Check size={13} /> Every mission on this deck is complete. Replay any for more stars.</div>}
    </motion.aside>
  );
}
