import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, X, ChevronRight, Timer } from 'lucide-react';
import { DISTRICTS } from '../data/cases.js';
import { districtUnlocked, districtCleared, districtStars, bigCaseNeed, caseUnlocked } from '../state/progress.js';
import { Stars, Typed } from './Bits.jsx';

// Where each district sits on the night map (viewBox 1000 x 640).
const SPOTS = {
  d1: { x: 470, y: 270, w: 120, h: 70 },
  d2: { x: 150, y: 470, w: 150, h: 60 },
  d3: { x: 165, y: 275, w: 130, h: 80 },
  d4: { x: 690, y: 285, w: 130, h: 80 },
  d5: { x: 820, y: 430, w: 120, h: 70 },
  d6: { x: 500, y: 450, w: 130, h: 70 },
  d7: { x: 250, y: 110, w: 120, h: 70 },
  d8: { x: 800, y: 110, w: 110, h: 90 },
};

function Buildings({ spot, seed, lit, color }) {
  const blocks = useMemo(() => {
    let s = seed * 9301 + 49297;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const out = [];
    let x = spot.x - spot.w / 2;
    while (x < spot.x + spot.w / 2 - 8) {
      const bw = 14 + r() * 22;
      const bh = spot.h * (0.45 + r() * 0.75);
      const windows = [];
      for (let wy = 6; wy < bh - 6; wy += 8) {
        for (let wx = 3; wx < bw - 4; wx += 6) if (r() > 0.55) windows.push([wx, wy]);
      }
      out.push({ x, w: bw, h: bh, windows });
      x += bw + 2;
    }
    return out;
  }, [spot, seed]);
  const base = spot.y + spot.h / 2;
  return (
    <g>
      {blocks.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${base - b.h})`}>
          <rect width={b.w} height={b.h} fill={lit ? '#141318' : '#0f0f12'} stroke={lit ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)'} />
          {b.windows.map(([wx, wy], j) => (
            <rect key={j} x={wx} y={wy} width="3" height="4" fill={lit ? (j % 7 === 0 ? color : '#f5d98a') : '#2a2a2e'} opacity={lit ? 0.35 + ((j * 37) % 50) / 100 : 0.6} />
          ))}
        </g>
      ))}
    </g>
  );
}

export function CityMap({ progress, selected, onSelect }) {
  return (
    <div className="dn-map">
      <svg viewBox="0 0 1000 640" className="dn-map-svg" role="img" aria-label="Night map of Port Ashgrove">
        <defs>
          <filter id="neon" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d1620" />
            <stop offset="1" stopColor="#05080c" />
          </linearGradient>
          <pattern id="waves" width="40" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 6 Q10 0 20 6 T40 6" fill="none" stroke="rgba(120,160,200,0.12)" strokeWidth="1" />
          </pattern>
        </defs>
        {/* harbor water */}
        <path d="M0 540 Q200 520 380 560 T760 570 T1000 545 V640 H0Z" fill="url(#water)" />
        <path d="M0 540 Q200 520 380 560 T760 570 T1000 545 V640 H0Z" fill="url(#waves)" className="dn-waves" />
        {/* streets */}
        <g stroke="rgba(237,230,214,0.07)" strokeWidth="10" fill="none" strokeLinecap="round">
          <path d="M60 360 H940" />
          <path d="M60 180 Q500 150 940 190" />
          <path d="M370 40 V560" />
          <path d="M620 40 V560" />
          <path d="M120 520 Q300 420 370 360" />
        </g>
        <g stroke="rgba(237,230,214,0.035)" strokeWidth="3" fill="none">
          {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${60 + i * 68} 40 V540`} />)}
          {Array.from({ length: 8 }, (_, i) => <path key={`h${i}`} d={`M60 ${60 + i * 64} H940`} />)}
        </g>
        {/* the case trail */}
        <path
          d={DISTRICTS.map((d, i) => `${i ? 'L' : 'M'}${SPOTS[d.id].x} ${SPOTS[d.id].y + 10}`).join(' ')}
          fill="none" stroke="#C1272D" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="6 8" className="dn-trail"
        />
        {DISTRICTS.map((d) => {
          const spot = SPOTS[d.id];
          const unlocked = districtUnlocked(progress, d);
          const cleared = districtCleared(progress, d);
          const isSel = selected === d.id;
          return (
            <g
              key={d.id}
              className={`dn-district${unlocked ? ' is-open' : ' is-locked'}${cleared ? ' is-cleared' : ''}${isSel ? ' is-selected' : ''}`}
              onClick={() => onSelect(d.id)}
              role="button"
              tabIndex={0}
              aria-label={`District ${d.n}: ${d.name}${unlocked ? '' : ' (locked)'}`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(d.id); } }}
            >
              <rect x={spot.x - spot.w / 2 - 14} y={spot.y - spot.h / 2 - 30} width={spot.w + 28} height={spot.h + 60} fill="transparent" />
              <Buildings spot={spot} seed={d.n} lit={unlocked} color={d.neon} />
              <g transform={`translate(${spot.x} ${spot.y - spot.h / 2 - 12})`}>
                <rect x={-spot.w / 2 - 6} y="-15" width={spot.w + 12} height="22" rx="3" fill="rgba(8,8,10,0.85)" stroke={unlocked ? d.neon : '#333'} strokeOpacity={cleared ? 1 : 0.6} filter={cleared ? 'url(#neon)' : undefined} />
                <text
                  textAnchor="middle"
                  y="1"
                  className={`dn-neon-text${unlocked && !cleared ? ' is-flicker' : ''}`}
                  fill={unlocked ? d.neon : '#5a5a62'}
                  filter={unlocked ? 'url(#neon)' : undefined}
                >
                  {d.name.toUpperCase()}
                </text>
              </g>
              <text x={spot.x} y={spot.y + spot.h / 2 + 22} textAnchor="middle" className="dn-map-sub" fill={unlocked ? '#a39d90' : '#55555c'}>
                {unlocked ? `${d.n} · ${cleared ? 'CLEARED' : `${districtStars(progress, d)}★`}` : `${d.n} · LOCKED`}
              </text>
              {cleared && (
                <g transform={`translate(${spot.x + spot.w / 2 - 6} ${spot.y - spot.h / 2 - 34}) rotate(12)`}>
                  <rect x="-30" y="-10" width="60" height="18" fill="none" stroke="#C1272D" strokeWidth="2" />
                  <text textAnchor="middle" y="4" className="dn-stamp-text" fill="#C1272D">SOLVED</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function DistrictPanel({ progress, districtId, onClose, onOpenCase }) {
  const d = DISTRICTS.find((x) => x.id === districtId);
  return (
    <AnimatePresence>
      {d && (
        <motion.aside
          key={d.id}
          className="dn-district-panel"
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          style={{ '--accent': d.neon }}
        >
          <button className="dn-icon-btn dn-panel-close" onClick={onClose} aria-label="Close district"><X size={18} /></button>
          <div className="dn-kicker">District {d.n}</div>
          <h2 className="dn-neon-title">{d.name}</h2>
          <div className="dn-beat">{d.beat}</div>
          {!districtUnlocked(progress, d) ? (
            <div className="dn-locked-note"><Lock size={16} /> Solve the big case in {DISTRICTS[d.n - 2].name} to open this district.</div>
          ) : (
            <>
              <p className="dn-intro"><Typed text={d.intro} speed={12} /></p>
              <div className="dn-district-meter">
                <span>{districtStars(progress, d)} / {d.cases.filter((c) => !c.big).length * 3} stars</span>
                <div className="dn-meter"><div style={{ width: `${(100 * districtStars(progress, d)) / (d.cases.filter((c) => !c.big).length * 3)}%` }} /></div>
              </div>
              <ol className="dn-case-list">
                {d.cases.map((c, i) => {
                  const full = { ...c, district: d.id, districtN: d.n, index: i };
                  const open = caseUnlocked(progress, full);
                  const rec = progress.cases[c.id];
                  return (
                    <li key={c.id}>
                      <button
                        className={`dn-folder${c.big ? ' is-big' : ''}${open ? '' : ' is-locked'}${rec?.solved ? ' is-solved' : ''}`}
                        disabled={!open}
                        onClick={() => onOpenCase(c.id)}
                      >
                        <span className="dn-folder-tab">{c.big ? 'BIG CASE' : `CASE ${d.n}-${i + 1}`}</span>
                        <span className="dn-folder-title">{c.title}</span>
                        <span className="dn-folder-meta">
                          {!open ? (
                            <span className="dn-folder-lock"><Lock size={13} /> {c.big ? `Needs ${bigCaseNeed(d)}★` : 'Locked'}</span>
                          ) : (
                            <>
                              {c.big && <Timer size={13} className="dn-dim" />}
                              <Stars n={rec?.stars || 0} />
                              <ChevronRight size={16} />
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
