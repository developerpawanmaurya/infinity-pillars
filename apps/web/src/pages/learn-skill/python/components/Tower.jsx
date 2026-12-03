import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Flame, ChevronRight, X } from 'lucide-react';
import { FLOORS, FLOOR_BY_ID, trialXp } from '../data/floors.js';
import { floorLit, floorOpen, floorSolved, floorStars, trialOpen } from '../state/progress.js';
import { Stars, Sigil, Typed } from './Bits.jsx';

const FH = 66; // floor height
const TOP = 150; // space for the observatory dome
const VW = 420;

function floorGeom(n) {
  const w = 300 - (n - 1) * 11;
  const y = TOP + (FLOORS.length - n) * FH;
  return { x: (VW - w) / 2, y, w };
}

export function TowerMap({ progress, selected, onSelect }) {
  const H = TOP + FLOORS.length * FH + 70;
  const current = FLOORS.find((f) => floorOpen(progress, f) && !floorLit(progress, f)) || FLOORS[FLOORS.length - 1];
  const allLit = FLOORS.every((f) => floorLit(progress, f));
  const top = floorGeom(FLOORS.length);
  return (
    <div className="at-tower-wrap">
      <svg className="at-tower" viewBox={`0 0 ${VW} ${H}`} role="group" aria-label="The tower, one floor per Python topic">
        <defs>
          <linearGradient id="stone" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1b1631" />
            <stop offset="45%" stopColor="#2c2550" />
            <stop offset="100%" stopColor="#14102a" />
          </linearGradient>
          <linearGradient id="hush" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(148,163,184,0)" />
            <stop offset="50%" stopColor="rgba(148,163,184,0.28)" />
            <stop offset="100%" stopColor="rgba(148,163,184,0)" />
          </linearGradient>
          <radialGradient id="moon" cx="40%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#FFF7E0" />
            <stop offset="100%" stopColor="#E8D9A8" />
          </radialGradient>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* moon */}
        <circle cx="356" cy="58" r="30" fill="url(#moon)" opacity="0.92" />
        <circle cx="368" cy="50" r="27" fill="#0B0A1A" opacity={allLit ? 0 : 0.85} />

        {/* observatory dome */}
        <g className={`at-dome${allLit ? ' is-lit' : ''}`}>
          <rect x={top.x - 6} y={TOP - 14} width={top.w + 12} height="14" fill="#2c2550" stroke="#4b4268" />
          <path d={`M${top.x + 6} ${TOP - 14} a${top.w / 2 - 6} ${top.w / 2 - 6} 0 0 1 ${top.w - 12} 0 z`} fill={allLit ? '#3b3170' : '#231d40'} stroke="#4b4268" strokeWidth="2" />
          <path d={`M${VW / 2 - 6} ${TOP - 14 - (top.w / 2 - 12)} l40 -34 l8 9 l-40 32 z`} fill="#6b5f9e" stroke="#8b80c0" />
          {allLit && <circle cx={VW / 2} cy={TOP - 60} r="70" fill="rgba(147,197,253,0.16)" filter="url(#glow)" />}
        </g>

        {/* the floors */}
        {FLOORS.map((f) => {
          const { x, y, w } = floorGeom(f.n);
          const open = floorOpen(progress, f);
          const lit = floorLit(progress, f);
          const sel = selected === f.id;
          const solved = floorSolved(progress, f);
          const winCount = 4;
          const gap = w / (winCount + 1);
          return (
            <g
              key={f.id}
              className={`at-floor${open ? ' is-open' : ' is-locked'}${lit ? ' is-lit' : ''}${sel ? ' is-selected' : ''}`}
              onClick={() => onSelect(f.id)}
              role="button"
              tabIndex={0}
              aria-label={`Floor ${f.n}: ${f.name}, ${open ? `${solved} of 5 trials done` : 'sealed'}`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(f.id); } }}
              style={{ '--fc': f.color }}
            >
              <rect x={x} y={y} width={w} height={FH} fill="url(#stone)" stroke={sel ? f.color : '#3b3355'} strokeWidth={sel ? 2.5 : 1.2} />
              <line x1={x} y1={y + FH - 6} x2={x + w} y2={y + FH - 6} stroke="#3b3355" strokeWidth="1" />
              {Array.from({ length: winCount }, (_, i) => {
                const wx = x + gap * (i + 1) - 9;
                const on = lit || i < solved;
                return (
                  <g key={i}>
                    <path d={`M${wx} ${y + 46} v-18 a9 9 0 0 1 18 0 v18 z`} fill={on ? f.color : open ? '#3a3260' : '#15122a'} opacity={on ? 0.95 : 1} className={on ? 'at-window is-on' : 'at-window'} filter={on ? 'url(#glow)' : undefined} />
                    <path d={`M${wx + 9} ${y + 20} v26 M${wx} ${y + 34} h18`} stroke="#14102a" strokeWidth="1.4" />
                  </g>
                );
              })}
              {/* brazier */}
              <g transform={`translate(${x + w + 6}, ${y + 22})`}>
                <path d="M0 18 h22 l-4 10 h-14 z" fill="#4b4268" />
                {lit && (
                  <g className="at-brazier-flame">
                    <path d="M11 18 c-9 -6 -4 -14 0 -20 c1 6 8 8 6 14 c3 -2 3 -5 2 -7 c4 5 2 12 -8 13 z" fill={f.color} filter="url(#glow)" />
                  </g>
                )}
              </g>
              {/* label */}
              <text x={x - 10} y={y + 30} textAnchor="end" className="at-floor-num">{String(f.n).padStart(2, '0')}</text>
              <text x={x - 10} y={y + 46} textAnchor="end" className="at-floor-name">{open ? f.name.replace(/^The /, '') : '· · ·'}</text>
              {!open && <rect x={x - 30} y={y + 4} width={w + 60} height={FH - 8} fill="url(#hush)" className="at-hush" />}
              {!open && <g transform={`translate(${VW / 2 - 7}, ${y + 26})`}><rect width="14" height="11" y="5" rx="2" fill="#475569" /><path d="M3 6 v-3 a4 4 0 0 1 8 0 v3" stroke="#475569" strokeWidth="2" fill="none" /></g>}
              {f.id === current.id && !allLit && (
                <circle className="at-marker" cx={x + 18} cy={y + FH - 14} r="5" fill="#F5C76B" filter="url(#glow)" />
              )}
            </g>
          );
        })}

        {/* door and ground */}
        {(() => {
          const { x, w } = floorGeom(1);
          const gy = TOP + FLOORS.length * FH;
          return (
            <g>
              <rect x={x - 14} y={gy} width={w + 28} height="16" fill="#1b1631" stroke="#3b3355" />
              <path d={`M0 ${gy + 16} q${VW / 4} -10 ${VW / 2} 0 t${VW / 2} 0 v60 h-${VW} z`} fill="#0f0c20" />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

export function FloorPanel({ progress, floorId, onOpenTrial, onClose }) {
  const f = FLOOR_BY_ID[floorId];
  if (!f) {
    return (
      <aside className="at-floor-panel is-empty">
        <p className="at-dim">Pick a floor of the tower.</p>
      </aside>
    );
  }
  const open = floorOpen(progress, f);
  const solved = floorSolved(progress, f);
  const stars = floorStars(progress, f);
  return (
    <motion.aside key={f.id} className="at-floor-panel" style={{ '--fc': f.color }} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
      <button className="at-icon-btn at-panel-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
      <div className="at-kicker">Floor {f.n} · {f.subtitle}</div>
      <h2 className="at-floor-title">{f.name}</h2>
      <div className="at-topic">{f.topic}</div>
      {open ? (
        <>
          <p className="at-floor-intro"><Typed key={f.id} text={f.intro} instant={!progress.settings.motion} /></p>
          <div className="at-floor-meter">
            <div className="at-meter"><div style={{ width: `${(solved / f.trials.length) * 100}%` }} /></div>
            <span>{solved}/{f.trials.length} trials</span>
            <span className="at-gold">★ {stars}/{f.trials.length * 3}</span>
            {floorLit(progress, f) && <span className="at-lit-tag"><Flame size={13} /> Lit</span>}
          </div>
          <ol className="at-trial-list">
            {f.trials.map((t, i) => {
              const tOpen = trialOpen(progress, t);
              const rec = progress.trials[t.id];
              return (
                <motion.li key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
                  <button
                    className={`at-trial-card${t.big ? ' is-big' : ''}${rec?.solved ? ' is-solved' : ''}${tOpen ? '' : ' is-locked'}`}
                    disabled={!tOpen}
                    onClick={() => onOpenTrial(t.id)}
                  >
                    <Sigil index={i} big={t.big} />
                    <span className="at-trial-meta">
                      <span className="at-trial-kicker">{t.big ? 'Grand Work' : `Trial ${f.n}-${i + 1}`} · {trialXp(t)} XP</span>
                      <span className="at-trial-name">{t.title}</span>
                    </span>
                    {rec?.solved ? <Stars n={rec.stars} size={13} /> : tOpen ? <ChevronRight size={18} className="at-dim" /> : <Lock size={15} className="at-dim" />}
                  </button>
                </motion.li>
              );
            })}
          </ol>
        </>
      ) : (
        <div className="at-sealed">
          <Lock size={18} />
          <p>The Hush still holds this floor. Light the brazier of <strong>{FLOORS[f.n - 2].name}</strong> to break the seal.</p>
        </div>
      )}
    </motion.aside>
  );
}
