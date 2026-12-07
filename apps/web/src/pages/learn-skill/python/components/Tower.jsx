import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Flame, ChevronRight, X } from 'lucide-react';
import { FLOORS, FLOOR_BY_ID, trialXp } from '../data/floors.js';
import { floorLit, floorOpen, floorSolved, floorStars, trialOpen } from '../state/progress.js';
import { Stars, Sigil, Typed, Fleuron } from './Bits.jsx';

// The tower as an engraved cross-section in the Archmage's notebook: one room
// per floor, each with a little ink vignette of what is taught there. Lit
// floors get a wash of their pigment; sealed ones are lost in hatched mist.

const VW = 600;
const FH = 80;
const TOP = 200;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const INK = '#2B1D12';

function geom(n) {
  const w = 304 - (n - 1) * 9;
  return { x: (VW - w) / 2, y: TOP + (FLOORS.length - n) * FH, w };
}

// One small vignette per floor, drawn in a 60 x 44 box.
function Vignette({ n }) {
  const p = { fill: 'none', stroke: INK, strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (n) {
    case 1: return (
      <g {...p}>
        {[0, 26].map((dx) => (
          <g key={dx} transform={`translate(${dx} 6)`}>
            <path d="M4 4 c-3 10 -3 22 0 32 h22 c3 -10 3 -22 0 -32 z" fill="#C9A26B" fillOpacity="0.35" />
            <path d="M2 14 h26 M2 27 h26" />
            <ellipse cx="15" cy="4" rx="11" ry="2.5" />
          </g>
        ))}
      </g>
    );
    case 2: return (
      <g {...p}>
        <path d="M14 30 h22 l-3 12 h-16 z" fill="#B4505F" fillOpacity="0.3" />
        <path d="M25 30 c0 -10 0 -18 0 -24 M25 22 c-8 -2 -12 -8 -12 -14 c7 1 11 6 12 14 M25 16 c6 -2 10 -7 10 -13 c-6 1 -9 5 -10 13" fill="#6B8E3A" fillOpacity="0.3" />
        <path d="M42 42 c0 -6 4 -10 4 -16 M46 30 c3 -2 5 -4 5 -7" />
      </g>
    );
    case 3: return (
      <g {...p}>
        <circle cx="22" cy="22" r="13" strokeWidth="6" strokeDasharray="4.6 3.6" />
        <circle cx="22" cy="22" r="9" fill="#B8862B" fillOpacity="0.25" />
        <circle cx="22" cy="22" r="3" />
        <circle cx="44" cy="32" r="8" strokeWidth="4.5" strokeDasharray="3.4 2.8" />
        <circle cx="44" cy="32" r="2" />
      </g>
    );
    case 4: return (
      <g {...p}>
        <path d="M4 42 h52" />
        <rect x="6" y="12" width="8" height="30" fill="#34558F" fillOpacity="0.3" />
        <rect x="15" y="8" width="7" height="34" fill="#B4505F" fillOpacity="0.3" />
        <rect x="23" y="16" width="9" height="26" fill="#6B8E3A" fillOpacity="0.3" />
        <path d="M34 42 l8 -28 l7 2 l-8 28 z" fill="#C98A2B" fillOpacity="0.3" />
        <path d="M8 18 h4 M17 14 h3 M25 22 h5" />
      </g>
    );
    case 5: return (
      <g {...p}>
        <rect x="6" y="4" width="44" height="38" fill="#8B5A2B" fillOpacity="0.2" />
        {[0, 1, 2].map((r) => [0, 1].map((c) => (
          <g key={`${r}${c}`}>
            <rect x={9 + c * 20} y={7 + r * 12} width="18" height="9" />
            <circle cx={18 + c * 20} cy={11.5 + r * 12} r="1.2" fill={INK} />
          </g>
        )))}
        <path d="M52 30 a4 4 0 1 1 0 0.1 M55 33 l5 5 M58 36 l-2 2" />
      </g>
    );
    case 6: return (
      <g {...p}>
        <path d="M6 18 h34 c0 6 -6 8 -12 8 v8 h8 v6 h-26 v-6 h8 v-8 c-8 0 -12 -3 -12 -8 z" fill="#5A4430" fillOpacity="0.35" />
        <path d="M44 6 l10 10 M40 14 l10 -10 l4 4 l-10 10 z" fill="#C2412D" fillOpacity="0.3" />
        <path d="M30 10 l2 -4 M34 12 l4 -3 M26 10 l-1 -4" stroke="#C2412D" />
      </g>
    );
    case 7: return (
      <g {...p}>
        <rect x="18" y="2" width="20" height="14" rx="2" fill="#C9A26B" fillOpacity="0.35" />
        <rect x="13" y="17" width="30" height="16" rx="3" fill="#B48A55" fillOpacity="0.35" />
        <path d="M13 20 h-6 v12 M43 20 h6 v12 M20 33 v10 h6 v-10 M30 33 v10 h6 v-10" />
        <circle cx="24" cy="9" r="1.6" fill="#C2412D" stroke="none" />
        <circle cx="32" cy="9" r="1.6" fill="#C2412D" stroke="none" />
      </g>
    );
    case 8: return (
      <g {...p}>
        <path d="M10 42 c-8 0 -10 -14 0 -20 v-10 h8 v10 c10 6 8 20 0 20 z" fill="#2F7F86" fillOpacity="0.3" />
        <path d="M18 16 c10 -10 22 -10 30 2 l4 18" />
        <path d="M46 36 h12 l-2 6 h-8 z" fill="#2F7F86" fillOpacity="0.2" />
        <path d="M4 42 h20" />
      </g>
    );
    case 9: return (
      <g {...p}>
        <path d="M6 30 h48 M6 40 h48" />
        <circle cx="8" cy="35" r="5" /><circle cx="52" cy="35" r="5" /><circle cx="30" cy="35" r="2" />
        <rect x="12" y="18" width="10" height="12" fill="#7A8A2E" fillOpacity="0.3" />
        <rect x="28" y="20" width="9" height="10" fill="#C98A2B" fillOpacity="0.3" />
        <rect x="42" y="16" width="8" height="14" fill="#34558F" fillOpacity="0.3" />
      </g>
    );
    case 10: return (
      <g {...p}>
        <circle cx="28" cy="18" r="14" fill="#7B3F6E" fillOpacity="0.22" />
        <path d="M20 12 c3 -4 8 -5 11 -4" />
        <path d="M16 34 h24 l4 8 h-32 z" fill="#8B5A2B" fillOpacity="0.3" />
        <path d="M48 6 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 z" fill="#B8862B" stroke="none" />
      </g>
    );
    default: return (
      <g {...p}>
        <circle cx="28" cy="22" r="17" strokeDasharray="2 3" />
        <circle cx="28" cy="22" r="5" fill="#C98A2B" fillOpacity="0.4" />
        <circle cx="45" cy="22" r="2.5" fill={INK} />
        <circle cx="19" cy="8" r="2" fill={INK} />
        <path d="M6 40 l2 -4 l2 4 M50 6 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1 z" />
      </g>
    );
  }
}

export function TowerMap({ progress, selected, onSelect }) {
  const H = TOP + FLOORS.length * FH + 90;
  const current = FLOORS.find((f) => floorOpen(progress, f) && !floorLit(progress, f)) || FLOORS[FLOORS.length - 1];
  const allLit = FLOORS.every((f) => floorLit(progress, f));
  const top = geom(FLOORS.length);
  const base = geom(1);
  const gy = TOP + FLOORS.length * FH;
  return (
    <div className="at-tower-wrap">
      <svg className="at-tower" viewBox={`0 0 ${VW} ${H}`} role="group" aria-label="The tower, one floor per Python topic">
        {/* sun and its rays, inked */}
        <g transform="translate(500 70)"><g className="at-sun">
          <circle r="26" fill={allLit ? '#E9C46A' : '#F1E2BE'} stroke={INK} strokeWidth="1.3" filter="url(#at-rough)" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <path key={i} d={`M${Math.cos(a) * 32} ${Math.sin(a) * 32} L${Math.cos(a) * (i % 2 ? 40 : 46)} ${Math.sin(a) * (i % 2 ? 40 : 46)}`} stroke={INK} strokeWidth="1.1" />;
          })}
          <path d="M-8 -4 q3 -3 6 0 M3 -4 q3 -3 6 0 M-6 8 q6 5 12 0" stroke={INK} strokeWidth="1.2" fill="none" />
        </g></g>
        {/* clouds */}
        <g className="at-cloud" stroke={INK} strokeWidth="1.1" fill="#F7EFDC" filter="url(#at-rough)">
          <path d="M60 120 c-4 -14 14 -20 22 -12 c4 -12 24 -12 26 2 c12 -2 16 12 6 14 z" />
          <path d="M400 168 c-3 -10 10 -14 16 -8 c3 -9 18 -9 19 1 c9 -1 12 9 4 10 z" />
        </g>

        {/* observatory dome and telescope */}
        <g className={`at-dome${allLit ? ' is-lit' : ''}`} filter="url(#at-rough)">
          {allLit && <circle cx={VW / 2} cy={TOP - 60} r="80" fill="#2F3E73" opacity="0.18" filter="url(#at-wash)" />}
          <path d={`M${top.x - 8} ${TOP} h${top.w + 16} v-12 h-${top.w + 16} z`} fill="#E2D3B0" stroke={INK} strokeWidth="1.4" />
          <path d={`M${top.x + 8} ${TOP - 12} a${top.w / 2 - 8} ${top.w / 2 - 8} 0 0 1 ${top.w - 16} 0 z`} fill={allLit ? '#B9C3DE' : '#E8DCC0'} stroke={INK} strokeWidth="1.6" />
          <path d={`M${top.x + 8} ${TOP - 12} a${top.w / 2 - 8} ${top.w / 2 - 8} 0 0 1 ${top.w - 16} 0 z`} fill="url(#at-hatch)" opacity="0.6" />
          <path d={`M${VW / 2} ${TOP - 12 - (top.w / 2 - 8)} v${top.w / 2 - 8}`} stroke={INK} strokeWidth="1" />
          <path d={`M${VW / 2 + 10} ${TOP - 40 - (top.w / 2 - 30)} l70 -46 l7 10 l-70 46 z`} fill="#B8862B" stroke={INK} strokeWidth="1.4" />
          <path d={`M${VW / 2 + 72} ${TOP - 40 - (top.w / 2 - 30) - 41} l6 -4 l9 13 l-6 4 z`} fill="#8B5A2B" stroke={INK} strokeWidth="1.2" />
        </g>

        {/* the floors */}
        {FLOORS.map((f) => {
          const { x, y, w } = geom(f.n);
          const open = floorOpen(progress, f);
          const lit = floorLit(progress, f);
          const sel = selected === f.id;
          const solved = floorSolved(progress, f);
          const isCur = f.id === current.id && !allLit;
          const left = f.n % 2 === 1;
          const lx = left ? x - 16 : x + w + 16;
          return (
            <g
              key={f.id}
              className={`at-floor${open ? ' is-open' : ' is-locked'}${lit ? ' is-lit' : ''}${sel ? ' is-selected' : ''}${isCur ? ' is-current' : ''}`}
              onClick={() => onSelect(f.id)}
              role="button"
              tabIndex={0}
              aria-label={`Floor ${f.n}: ${f.name}, ${open ? `${solved} of 5 trials done` : 'sealed'}`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(f.id); } }}
              style={{ '--fc': f.color }}
            >
              {/* outer wall, hatched like stone */}
              <rect x={x - 10} y={y} width={w + 20} height={FH} fill="url(#at-hatch-x)" />
              <rect x={x - 10} y={y} width={w + 20} height={FH} fill="none" stroke={INK} strokeWidth="1.4" filter="url(#at-rough)" />
              {/* the room */}
              <rect x={x} y={y + 6} width={w} height={FH - 12} className="at-room" fill={open ? '#F6EEDB' : '#DCCFB1'} stroke={INK} strokeWidth="1.1" />
              {lit && <rect x={x + 6} y={y + 10} width={w - 12} height={FH - 20} fill={f.color} opacity="0.42" filter="url(#at-wash)" className="at-room-wash" />}
              {open && !lit && solved > 0 && <rect x={x + 6} y={y + 10} width={(w - 12) * (solved / 5)} height={FH - 20} fill={f.color} opacity="0.22" filter="url(#at-wash)" />}
              {!open && <rect x={x} y={y + 6} width={w} height={FH - 12} fill="url(#at-stipple)" />}
              {/* floorboards */}
              <path d={`M${x} ${y + FH - 6} h${w}`} stroke={INK} strokeWidth="2" />
              {/* vignette */}
              <g transform={`translate(${x + 22} ${y + 21})`} opacity={open ? 1 : 0.28}><Vignette n={f.n} /></g>
              {/* arched windows */}
              {[0, 1].map((i) => {
                const wx = x + w - 92 + i * 38;
                const on = lit || solved > i * 2;
                return (
                  <g key={i}>
                    {on && <ellipse cx={wx + 9} cy={y + 34} rx="16" ry="18" fill="#F2C14E" opacity="0.35" filter="url(#at-wash)" />}
                    <path d={`M${wx} ${y + 52} v-22 a9 9 0 0 1 18 0 v22 z`} fill={on ? '#F5D78A' : open ? '#CFC1A0' : '#B9AC8E'} stroke={INK} strokeWidth="1.2" />
                    <path d={`M${wx + 9} ${y + 21} v31 M${wx} ${y + 38} h18`} stroke={INK} strokeWidth="0.9" />
                  </g>
                );
              })}
              {/* brazier on the wall */}
              <g transform={`translate(${left ? x + w - 40 : x + w - 40} ${y + 50})`}>
                <path d="M0 0 h16 l-3 8 h-10 z" fill="#5A4430" stroke={INK} strokeWidth="1" />
                {lit && (
                  <g className="at-brazier-flame">
                    <path d="M8 0 c-7 -5 -4 -11 0 -16 c1 5 6 6 5 11 c2 -1 2 -4 1 -5 c3 4 1 9 -6 10 z" fill="#E9A23B" stroke={INK} strokeWidth="0.8" />
                  </g>
                )}
              </g>
              {/* the Hush: grey mist over sealed floors */}
              {!open && (
                <g className="at-hush">
                  <path d={`M${x - 24} ${y + 30} q30 -14 60 0 t60 0 t60 0 t60 0 t60 0 t60 0`} stroke="#7d7466" strokeWidth="1.2" fill="none" opacity="0.7" />
                  <path d={`M${x - 6} ${y + 46} q30 -12 60 0 t60 0 t60 0 t60 0 t60 0`} stroke="#7d7466" strokeWidth="1.1" fill="none" opacity="0.55" />
                  <g transform={`translate(${VW / 2 - 7} ${y + 26})`}>
                    <rect width="14" height="11" y="6" rx="1.5" fill="#8A7356" stroke={INK} strokeWidth="1" />
                    <path d="M3 7 v-3 a4 4 0 0 1 8 0 v3" stroke={INK} strokeWidth="1.4" fill="none" />
                  </g>
                </g>
              )}
              {/* label plate with leader line */}
              <path d={left ? `M${x - 10} ${y + FH / 2} H${lx - 6}` : `M${x + w + 10} ${y + FH / 2} H${lx + 6}`} stroke={INK} strokeWidth="0.8" strokeDasharray="2 2.5" />
              <text x={left ? lx - 10 : lx + 10} y={y + FH / 2 - 4} textAnchor={left ? 'end' : 'start'} className="at-floor-num">{ROMAN[f.n - 1]}</text>
              <text x={left ? lx - 10 : lx + 10} y={y + FH / 2 + 13} textAnchor={left ? 'end' : 'start'} className="at-floor-name">{open ? f.name.replace(/^The /, '') : 'sealed'}</text>
              {isCur && (
                <g transform={`translate(${x + w / 2 - 4} ${y + FH - 18})`}><g className="at-marker">
                  <circle r="9" fill="#C2412D" opacity="0.25" />
                  <path d="M0 -12 c-5 6 -4 10 0 12 c4 -2 5 -6 0 -12 z" fill="#E9A23B" stroke={INK} strokeWidth="0.9" />
                  <rect x="-2" y="0" width="4" height="7" fill="#F4EAD3" stroke={INK} strokeWidth="0.8" />
                </g></g>
              )}
              {sel && <rect x={x - 14} y={y - 3} width={w + 28} height={FH + 6} fill="none" stroke="#C2412D" strokeWidth="1.8" strokeDasharray="6 4" className="at-sel-ring" />}
            </g>
          );
        })}

        {/* door, steps and the hill */}
        <g filter="url(#at-rough)">
          <path d={`M0 ${gy + 18} C120 ${gy - 4} 220 ${gy + 10} 300 ${gy + 6} S480 ${gy - 6} 600 ${gy + 14} V${H} H0 Z`} fill="#E2D3B0" stroke={INK} strokeWidth="1.4" />
          <path d={`M0 ${gy + 18} C120 ${gy - 4} 220 ${gy + 10} 300 ${gy + 6} S480 ${gy - 6} 600 ${gy + 14} V${H} H0 Z`} fill="url(#at-hatch)" opacity="0.5" />
          <rect x={base.x - 18} y={gy - 2} width={base.w + 36} height="14" fill="#CDBD98" stroke={INK} strokeWidth="1.3" />
          <path d={`M${VW / 2 - 16} ${gy - 2} v-30 a16 16 0 0 1 32 0 v30 z`} fill="#8B5A2B" stroke={INK} strokeWidth="1.4" />
          <path d={`M${VW / 2} ${gy - 46} v44`} stroke={INK} strokeWidth="0.9" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${40 + i * 14} ${gy + 40 + i * 6} l6 -14 l6 14`} stroke={INK} strokeWidth="1" fill="none" />)}
          {[0, 1, 2].map((i) => <path key={i} d={`M${470 + i * 18} ${gy + 34 + i * 4} c-4 -10 2 -18 6 -22 c4 4 10 12 6 22 z`} fill="#6B8E3A" fillOpacity="0.35" stroke={INK} strokeWidth="1" />)}
        </g>
        <text x={VW / 2} y={H - 22} textAnchor="middle" className="at-tower-caption">Turris Seraphinæ · a section, drawn from memory</text>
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
    <motion.aside key={f.id} className="at-floor-panel" style={{ '--fc': f.color }} initial={{ opacity: 0, y: 16, rotate: 0.8 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.4 }}>
      <button className="at-icon-btn at-panel-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
      <div className="at-kicker">Floor {ROMAN[f.n - 1]} · {f.subtitle}</div>
      <h2 className="at-floor-title">{f.name}</h2>
      <div className="at-topic">{f.topic}</div>
      <Fleuron />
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
                      <span className="at-trial-kicker">{t.big ? 'Grand Work' : `Commission ${f.n}-${i + 1}`} · {trialXp(t)} XP{rec?.gilded ? ' · gilded' : ''}</span>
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
