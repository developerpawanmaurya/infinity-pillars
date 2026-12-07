import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, ArrowRight } from 'lucide-react';
import { PIERS, ALL_LEVELS, levelKind, levelXp, levelPay } from '../data/levels.js';
import { UPGRADES, pierOpen, pierStars } from '../state/progress.js';
import { Stars, FlagShape, PIER_FLAGS, INK, PAPER, C, Flag } from './Bits.jsx';

// Port Meridian as an illustrated chart. The Docker piers (1-5) are jetties
// that reach from the town into the bay; the Kubernetes piers (6-8) are
// anchorages out at sea, where whole ships are the unit of work. Every
// contract is a berth: delivered ones hold a crate in the pier's colour.

const KIND = { cli: 'docker CLI', dockerfile: 'Dockerfile', compose: 'compose', kubernetes: 'kubectl' };
const VW = 1200;
const VH = 640;
const SHORE = 520;
const JETTY_X = [110, 320, 530, 740, 960];
const ANCHOR = [{ x: 260, y: 100 }, { x: 600, y: 92 }, { x: 950, y: 100 }];
const JLEN = 270;

function berthsFor(p) {
  if (p.n <= 5) {
    const x = JETTY_X[p.n - 1];
    return p.levels.map((l, i) => (i === 4 ? { x, y: SHORE - JLEN - 4, big: true } : { x: x + (i % 2 ? 46 : -46), y: SHORE - 58 - i * 50 }));
  }
  const a = ANCHOR[p.n - 6];
  return p.levels.map((l, i) => {
    if (i === 4) return { x: a.x, y: a.y, big: true };
    const ang = Math.PI * (0.85 + i * 0.43);
    return { x: a.x + Math.cos(ang) * 112, y: a.y + Math.sin(ang) * 54 + 18 };
  });
}

function Fog({ x, y, w, h }) {
  return (
    <g aria-hidden="true" className="hb-fog">
      <filter id="hbm-blur"><feGaussianBlur stdDeviation="10" /></filter>
      <g filter="url(#hbm-blur)">
        <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={PAPER} opacity="0.8" />
        {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={x + (w / 4) * i + w / 8} cy={y + (i % 2 ? h * 0.3 : h * 0.7)} rx={w / 3.4} ry={h / 4} fill={PAPER} opacity="0.75" />)}
      </g>
    </g>
  );
}

function Berth({ l, b, state, color, onSelect, selected, current }) {
  const { x, y, big } = b;
  const w = big ? 74 : 46; const h = big ? 30 : 22;
  const label = `${l.title}: ${state === 'done' ? 'delivered' : state === 'open' ? 'open' : 'locked'}`;
  const act = () => state !== 'locked' && onSelect(l.id);
  return (
    <g
      className={`hb-berth hb-berth--${state}${selected ? ' is-sel' : ''}`}
      role="button"
      tabIndex={state === 'locked' ? -1 : 0}
      aria-label={label}
      aria-disabled={state === 'locked'}
      onClick={act}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } }}
    >
      <rect x={x - w / 2 - 8} y={y - h / 2 - 10} width={w + 16} height={h + 20} fill="transparent" />
      {big && <path d={`M${x - 58} ${y + 8} H${x + 58} L${x + 46} ${y + 30} H${x - 46}z`} fill={state === 'locked' ? '#A69E90' : C.blue} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      {state === 'done' ? (
        <g>
          <rect x={x - w / 2} y={y - h / 2 - (big ? 8 : 0)} width={w} height={h} fill={color} stroke={INK} strokeWidth="2.5" />
          {Array.from({ length: big ? 6 : 3 }, (_, i) => <line key={i} x1={x - w / 2 + ((i + 1) * w) / (big ? 7 : 4)} y1={y - h / 2 + 3 - (big ? 8 : 0)} x2={x - w / 2 + ((i + 1) * w) / (big ? 7 : 4)} y2={y + h / 2 - 3 - (big ? 8 : 0)} stroke={INK} strokeOpacity="0.3" strokeWidth="1.5" />)}
        </g>
      ) : (
        <rect x={x - w / 2} y={y - h / 2 - (big ? 8 : 0)} width={w} height={h} fill={state === 'open' ? PAPER : '#D9CFBD'} stroke={INK} strokeWidth="2" strokeDasharray={state === 'open' ? '0' : '4 3'} />
      )}
      <text x={x} y={y + (big ? -2 : 5)} className="hb-berth-n" textAnchor="middle">{state === 'locked' ? '' : big ? '★' : l.index + 1}</text>
      {current && (
        <g className="hb-beacon">
          <circle cx={x} cy={y - h / 2 - 22} r="9" fill={C.red} stroke={INK} strokeWidth="2" />
          <path d={`M${x} ${y - h / 2 - 13} v8`} stroke={INK} strokeWidth="2" />
          <circle cx={x} cy={y - h / 2 - 22} r="16" fill="none" stroke={C.red} strokeWidth="2" className="hb-ping" />
        </g>
      )}
    </g>
  );
}

function Chart({ progress, currentId, selId, onSelect }) {
  const has = (id) => !!progress.upgrades[id];
  return (
    <svg className="hb-chart" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Port Meridian chart">
      <defs>
        <linearGradient id="hbm-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B8790" /><stop offset="1" stopColor={C.sea} /></linearGradient>
        <pattern id="hbm-grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0 H0 V60" fill="none" stroke={C.foam} strokeOpacity="0.14" strokeWidth="1" /></pattern>
      </defs>
      <rect width={VW} height={VH} fill="url(#hbm-sea)" />
      <rect width={VW} height={VH} fill="url(#hbm-grid)" />
      {/* depth soundings and compass: it is a chart, after all */}
      <g className="hb-soundings" aria-hidden="true">
        {[[120, 300, 12], [430, 330, 18], [700, 280, 21], [880, 330, 16], [1100, 260, 30], [80, 80, 40], [470, 230, 26], [770, 60, 44], [1120, 420, 14]].map(([x, y, d]) => <text key={`${x}${y}`} x={x} y={y}>{d}</text>)}
      </g>
      <g transform="translate(1136 250)" aria-hidden="true">
        <circle r="44" fill={PAPER} fillOpacity="0.15" stroke={PAPER} strokeOpacity="0.6" />
        <path d="M0 -40 L8 0 L0 40 L-8 0z" fill={PAPER} stroke={INK} strokeWidth="1.5" />
        <path d="M0 -40 L8 0 L-8 0z" fill={C.red} />
        <text y="-48" textAnchor="middle" className="hb-compass">N</text>
      </g>
      <g className="hb-swell" stroke={C.foam} strokeOpacity="0.35" strokeWidth="2" fill="none" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((r) => <path key={r} d={Array.from({ length: 10 }, (_, i) => `M${i * 130 + (r % 2) * 60 + 20} ${60 + r * 78} q12 -6 24 0`).join(' ')} />)}
      </g>
      {/* the town */}
      <path d={`M0 ${SHORE} Q150 ${SHORE - 14} 300 ${SHORE + 4} T600 ${SHORE - 2} T900 ${SHORE + 6} T1200 ${SHORE - 8} V${VH} H0z`} fill="#EBD9B4" stroke={INK} strokeWidth="3" />
      <path d={`M0 ${SHORE + 14} Q150 ${SHORE} 300 ${SHORE + 18} T600 ${SHORE + 12} T900 ${SHORE + 20} T1200 ${SHORE + 6}`} fill="none" stroke={INK} strokeOpacity="0.25" strokeWidth="2" strokeDasharray="10 8" />
      <g aria-hidden="true">
        {[[30, 590, C.red], [196, 586, C.mustard], [236, 600, C.blue], [418, 592, C.green], [614, 588, C.rust], [652, 600, C.blue], [836, 590, C.lilac], [1060, 588, C.red], [1100, 600, C.green]].map(([x, y, col]) => (
          <g key={`${x}`}><rect x={x} y={y} width="34" height="26" fill={col} stroke={INK} strokeWidth="2" /><path d={`M${x - 3} ${y} L${x + 17} ${y - 14} L${x + 37} ${y}z`} fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" /></g>
        ))}
        <text x="600" y="628" textAnchor="middle" className="hb-town">PORT MERIDIAN</text>
      </g>
      {has('warehouse') && <g aria-hidden="true"><rect x="270" y="586" width="110" height="34" fill={C.rust} stroke={INK} strokeWidth="2.5" /><path d="M264 588 L325 566 L386 588z" fill={PAPER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />{[0, 1, 2].map((i) => <rect key={i} x={282 + i * 32} y="598" width="22" height="22" fill={INK} />)}</g>}
      {has('tower') && <g aria-hidden="true"><rect x="1150" y="470" width="14" height="96" fill={PAPER} stroke={INK} strokeWidth="2.5" /><rect x="1138" y="450" width="38" height="24" fill="#BFE3E8" stroke={INK} strokeWidth="2.5" /><circle cx="1157" cy="444" r="4" fill={C.red} className="hb-blink" /></g>}
      {has('lights') && Array.from({ length: 16 }, (_, i) => <circle key={i} cx={30 + i * 74} cy={SHORE + 2 + Math.sin(i) * 6} r="4" fill="#FFE08A" stroke={INK} strokeWidth="1.2" className="hb-blink" style={{ animationDelay: `${i * 0.2}s` }} />)}

      {/* piers */}
      {PIERS.map((p) => {
        const open = pierOpen(progress, p);
        const bs = berthsFor(p);
        const isJetty = p.n <= 5;
        const x = isJetty ? JETTY_X[p.n - 1] : ANCHOR[p.n - 6].x;
        return (
          <g key={p.id} className={`hb-pier-g${open ? '' : ' is-locked'}`}>
            {isJetty ? (
              <g>
                <rect x={x - 22} y={SHORE - JLEN} width="44" height={JLEN + 4} fill={p.n === 5 ? '#9C8F7C' : C.concrete} stroke={INK} strokeWidth="2.5" />
                {p.n === 5 && <path d={Array.from({ length: 30 }, (_, i) => `M${x - 14} ${SHORE - JLEN + 4 + i * 9} h28`).join(' ')} stroke={INK} strokeWidth="2" />}
                {p.n === 5 && <path d={`M${x - 10} ${SHORE - JLEN} V${SHORE} M${x + 10} ${SHORE - JLEN} V${SHORE}`} stroke={C.steel} strokeWidth="3" />}
                {Array.from({ length: 7 }, (_, i) => <rect key={i} x={x - 26} y={SHORE - JLEN + 20 + i * 36} width="6" height="10" fill={INK} />)}
                {Array.from({ length: 7 }, (_, i) => <rect key={`r${i}`} x={x + 20} y={SHORE - JLEN + 20 + i * 36} width="6" height="10" fill={INK} />)}
              </g>
            ) : (
              <g>
                <ellipse cx={x} cy={ANCHOR[p.n - 6].y + 20} rx="148" ry="78" fill="none" stroke={PAPER} strokeOpacity="0.55" strokeWidth="2" strokeDasharray="8 7" />
                <path d={`M${x} ${ANCHOR[p.n - 6].y + 40} v26 m-12 -8 q12 14 24 0`} stroke={PAPER} strokeWidth="3" fill="none" strokeLinecap="round" />
              </g>
            )}
            {/* name board */}
            <g transform={`translate(${isJetty ? x : x} ${isJetty ? SHORE + 30 : ANCHOR[p.n - 6].y - 62})`}>
              <rect x="-74" y="-16" width="148" height="30" fill={PAPER} stroke={INK} strokeWidth="2.5" />
              <FlagShape letter={PIER_FLAGS[p.n - 1]} x={-68} y={-11} w={28} h={20} />
              <text x="-34" y="4" className="hb-board">{p.n}. {p.name}</text>
            </g>
            {p.levels.map((l, i) => {
              const st = progress.levels[l.id];
              const unlocked = open && (i === 0 || progress.levels[p.levels[i - 1].id]?.solved || st?.solved);
              return <Berth key={l.id} l={l} b={bs[i]} color={p.color} state={st?.solved ? 'done' : unlocked ? 'open' : 'locked'} selected={selId === l.id} current={currentId === l.id} onSelect={onSelect} />;
            })}
            {!open && (isJetty ? <Fog x={x - 80} y={SHORE - JLEN - 30} w={160} h={JLEN + 30} /> : <Fog x={x - 160} y={ANCHOR[p.n - 6].y - 80} w={320} h={180} />)}
            {!open && <g transform={`translate(${x} ${isJetty ? SHORE - 150 : ANCHOR[p.n - 6].y + 10})`} aria-hidden="true"><rect x="-13" y="-6" width="26" height="20" rx="3" fill={INK} /><path d="M-8 -6 v-6 a8 8 0 0 1 16 0 v6" fill="none" stroke={INK} strokeWidth="4" /></g>}
          </g>
        );
      })}

      {has('lighthouse') && <g aria-hidden="true"><path d="M20 250 L30 170 H44 L54 250z" fill={PAPER} stroke={INK} strokeWidth="2.5" /><rect x="26" y="196" width="24" height="10" fill={C.red} /><rect x="27" y="152" width="20" height="18" fill="#FFE08A" stroke={INK} strokeWidth="2.5" className="hb-glow" /></g>}
      {has('ship') && <g aria-hidden="true" className="hb-drift"><path d="M1020 350 h164 l-16 22 h-134z" fill={C.blue} stroke={INK} strokeWidth="2.5" />{[C.red, C.mustard, C.green, C.lilac].map((c, i) => <rect key={c} x={1032 + i * 30} y="334" width="28" height="16" fill={c} stroke={INK} strokeWidth="1.5" />)}<rect x="1154" y="328" width="22" height="22" fill={PAPER} stroke={INK} strokeWidth="2" /></g>}
      {has('tug') && <g className="hb-tug" aria-hidden="true"><path d="M0 0 h44 l-8 12 h-30z" fill={C.rust} stroke={INK} strokeWidth="2" /><rect x="12" y="-12" width="16" height="12" fill={PAPER} stroke={INK} strokeWidth="2" /></g>}
      {has('crane') && <g aria-hidden="true"><path d={`M${JETTY_X[0] + 30} ${SHORE} V${SHORE - 120} H${JETTY_X[0] + 110}`} fill="none" stroke={C.red} strokeWidth="7" /><path d={`M${JETTY_X[0] + 30} ${SHORE} V${SHORE - 120} H${JETTY_X[0] + 110}`} fill="none" stroke={INK} strokeWidth="1.5" /></g>}
      {has('gulls') && [0, 1, 2].map((i) => <path key={i} d={`M${700 + i * 70} ${250 + i * 14} q7 -8 14 0 q7 -8 14 0`} stroke={INK} fill="none" strokeWidth="2" className="hb-gull" style={{ animationDelay: `${i * 1.1}s` }} />)}
      {has('fireworks') && Object.values(progress.levels).some((l) => l.solved) && [0, 1].map((i) => <circle key={i} cx={460 + i * 300} cy="70" r="5" fill={C.mustard} className="hb-fw" style={{ animationDelay: `${i * 1.3}s` }} />)}
    </svg>
  );
}

export default function PortMap({ progress, currentId, onOpen, onShop, name }) {
  const done = Object.values(progress.levels).filter((l) => l.solved).length;
  const total = ALL_LEVELS.length;
  const [selId, setSelId] = useState(currentId);
  const sel = ALL_LEVELS.find((l) => l.id === selId) || ALL_LEVELS[0];
  const selPier = PIERS[sel.pier - 1];
  const st = progress.levels[sel.id];
  const scroller = useRef(null);
  useEffect(() => {
    // On narrow screens the chart scrolls sideways: bring the current pier into view.
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const l = ALL_LEVELS.find((x) => x.id === currentId);
    const px = l.pier <= 5 ? JETTY_X[l.pier - 1] : ANCHOR[l.pier - 6].x;
    el.scrollLeft = (px / VW) * el.scrollWidth - el.clientWidth / 2;
  }, [currentId]);

  return (
    <div className="hb-map">
      <div className="hb-map-head">
        <div>
          <div className="hb-kicker">Harbour chart · {done} of {total} contracts delivered</div>
          <h1 className="hb-page-title">{name ? `Ahoy, ${name}` : 'Port Meridian'}</h1>
          <p className="hb-lede">The jetties teach Docker. Past the breakwater, the anchorages teach Kubernetes. Deliver a pier's starred contract to clear the fog from the next one.</p>
        </div>
        <button type="button" className="hb-btn hb-btn--ghost" onClick={onShop}>Port upgrades · {Object.keys(progress.upgrades).length}/{UPGRADES.length}</button>
      </div>
      <div className="hb-map-body">
        <div className="hb-chart-wrap" ref={scroller}>
          <Chart progress={progress} currentId={currentId} selId={selId} onSelect={setSelId} />
        </div>
        <AnimatePresence mode="wait">
          <motion.aside key={sel.id} className="hb-ticket" style={{ '--pc': selPier.color }} initial={{ opacity: 0, x: 16, rotate: 1.5 }} animate={{ opacity: 1, x: 0, rotate: 0.6 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.25 }}>
            <div className="hb-ticket-top">
              <Flag letter={PIER_FLAGS[selPier.n - 1]} size={20} />
              <span>Pier {selPier.n} · {selPier.name}</span>
              <span className="hb-ticket-no">No. {sel.id}</span>
            </div>
            <h2>{sel.title}</h2>
            <div className="hb-ticket-meta"><span>{KIND[levelKind(sel)]}</span><span>₵ {levelPay(sel)}</span><span>{levelXp(sel)} XP</span>{sel.big && <span className="hb-ticket-big">big contract</span>}</div>
            <p className="hb-ticket-brief">“{sel.brief}”</p>
            <div className="hb-ticket-from">— {sel.client}</div>
            <div className="hb-ticket-foot">
              {st?.solved ? <span className="hb-stamp-done">Delivered <Stars n={st.stars} size={13} />{st.bonus ? ' · gold seal' : ''}</span> : <span className="hb-dim">{selPier.topic}</span>}
              <button type="button" className="hb-btn hb-btn--go" onClick={() => onOpen(sel.id)}>{st?.solved ? 'Run it again' : 'Take the contract'} <ArrowRight size={16} /></button>
            </div>
          </motion.aside>
        </AnimatePresence>
      </div>
      <div className="hb-legend">
        {PIERS.map((p) => {
          const open = pierOpen(progress, p);
          const cleared = p.levels.filter((l) => progress.levels[l.id]?.solved).length;
          return (
            <button type="button" key={p.id} className={`hb-legend-row${open ? '' : ' is-locked'}`} style={{ '--pc': p.color }} disabled={!open} onClick={() => setSelId((p.levels.find((l) => !progress.levels[l.id]?.solved) || p.levels[4]).id)}>
              <Flag letter={PIER_FLAGS[p.n - 1]} size={16} />
              <b>{p.name}</b>
              <small>{p.topic}</small>
              <span className="hb-legend-prog">{open ? <>{cleared}/5 · {pierStars(progress, p)}★</> : <Lock size={13} />}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
