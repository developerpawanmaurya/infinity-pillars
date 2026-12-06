import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Play, RotateCcw, Crosshair, Filter, Scissors, KeyRound } from 'lucide-react';
import { OPS, MODE_LABEL } from '../data/ops.js';
import { opOpen, opClosed, opStars, opSolved, levelOpen } from '../state/progress.js';
import { Oriole, Stars } from './Bits.jsx';

// Each operation is a blip on the station's radar, laid out on a spiral from
// the centre (Berlin) outwards (Station Zero).
const POS = OPS.map((o, i) => {
  const a = (-100 + i * 101) * (Math.PI / 180);
  const r = 0.16 + i * 0.1;
  return { x: 0.5 + Math.cos(a) * r * 0.47, y: 0.5 + Math.sin(a) * r * 0.47 };
});

const MODE_ICON = { match: Filter, extract: Scissors, replace: KeyRound };

export function RadarMap({ progress, selected, onSelect, motionOn }) {
  const S = 600;
  return (
    <div className="cr-radar-wrap">
      <svg viewBox={`0 0 ${S} ${S}`} className="cr-radar" role="img" aria-label="Operations radar">
        <defs>
          <radialGradient id="cr-scope" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0b2a1c" />
            <stop offset="100%" stopColor="#03100a" />
          </radialGradient>
          <linearGradient id="cr-sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#39FF88" stopOpacity="0" />
            <stop offset="100%" stopColor="#39FF88" stopOpacity="0.35" />
          </linearGradient>
          <filter id="cr-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <clipPath id="cr-clip"><circle cx={S / 2} cy={S / 2} r={S / 2 - 6} /></clipPath>
        </defs>
        <circle cx={S / 2} cy={S / 2} r={S / 2 - 6} fill="url(#cr-scope)" stroke="#39FF88" strokeOpacity="0.45" strokeWidth="2" />
        <g clipPath="url(#cr-clip)">
          {[0.2, 0.4, 0.6, 0.8].map((k) => <circle key={k} cx={S / 2} cy={S / 2} r={(S / 2) * k} fill="none" stroke="#39FF88" strokeOpacity="0.12" />)}
          <line x1={S / 2} y1="0" x2={S / 2} y2={S} stroke="#39FF88" strokeOpacity="0.1" />
          <line x1="0" y1={S / 2} x2={S} y2={S / 2} stroke="#39FF88" strokeOpacity="0.1" />
          {Array.from({ length: 36 }, (_, i) => {
            const a = (i * 10 * Math.PI) / 180;
            const r1 = S / 2 - 6;
            const r0 = r1 - (i % 3 === 0 ? 14 : 7);
            return <line key={i} x1={S / 2 + Math.cos(a) * r0} y1={S / 2 + Math.sin(a) * r0} x2={S / 2 + Math.cos(a) * r1} y2={S / 2 + Math.sin(a) * r1} stroke="#39FF88" strokeOpacity="0.35" />;
          })}
          {motionOn && (
            <g className="cr-sweep">
              <path d={`M${S / 2} ${S / 2} L${S} ${S / 2} A${S / 2} ${S / 2} 0 0 0 ${S / 2 + Math.cos(-0.7) * S / 2} ${S / 2 + Math.sin(-0.7) * S / 2} Z`} fill="url(#cr-sweep)" />
              <line x1={S / 2} y1={S / 2} x2={S} y2={S / 2} stroke="#39FF88" strokeOpacity="0.9" strokeWidth="2" />
            </g>
          )}
          {/* the route between operations */}
          {OPS.slice(1).map((o, i) => {
            const a = POS[i];
            const b = POS[i + 1];
            const done = opClosed(progress, OPS[i]);
            return <line key={o.id} x1={a.x * S} y1={a.y * S} x2={b.x * S} y2={b.y * S} stroke="#39FF88" strokeOpacity={done ? 0.6 : 0.15} strokeDasharray={done ? '0' : '4 6'} strokeWidth={done ? 2 : 1.5} />;
          })}
        </g>
        {OPS.map((o, i) => {
          const p = POS[i];
          const open = opOpen(progress, o);
          const closed = opClosed(progress, o);
          const sel = selected === o.id;
          const current = open && !closed;
          const x = p.x * S;
          const y = p.y * S;
          const left = p.x < 0.45;
          return (
            <g
              key={o.id}
              className={`cr-blip${open ? ' open' : ' locked'}${sel ? ' sel' : ''}`}
              transform={`translate(${x} ${y})`}
              onClick={() => onSelect(o.id)}
              role="button"
              tabIndex={0}
              aria-label={`Operation ${o.n}, ${o.city}${open ? '' : ', locked'}`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(o.id); } }}
            >
              {current && motionOn && <circle r="12" fill="none" stroke={o.color} className="cr-ping" />}
              {sel && <circle r="22" fill="none" stroke={o.color} strokeOpacity="0.8" strokeDasharray="3 4" className={motionOn ? 'cr-spin' : ''} />}
              <circle r="30" fill="transparent" />
              <circle r={closed ? 9 : 8} fill={open ? o.color : '#244436'} filter={open ? 'url(#cr-glow)' : undefined} />
              {!open && <text y="4" textAnchor="middle" fontSize="9" fill="#5d8b75">✕</text>}
              <text x={left ? -16 : 16} y="-4" textAnchor={left ? 'end' : 'start'} className="cr-blip-label" fill={open ? '#d8ffe9' : '#4f7a66'}>{open ? o.city.toUpperCase() : 'ENCRYPTED'}</text>
              <text x={left ? -16 : 16} y="10" textAnchor={left ? 'end' : 'start'} className="cr-blip-sub" fill={open ? o.color : '#3c5f50'}>OP {o.n} · {opSolved(progress, o)}/{o.levels.length}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function OpPanel({ progress, opId, onOpenLevel }) {
  const o = OPS.find((x) => x.id === opId) || OPS[0];
  const open = opOpen(progress, o);
  return (
    <motion.div key={o.id} className="cr-op-panel" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }} style={{ '--op': o.color }}>
      <div className="cr-op-head">
        <div>
          <div className="cr-kicker" style={{ color: o.color }}>Operation {o.n} · {o.code}</div>
          <h2 className="cr-op-title">{o.city}</h2>
          <div className="cr-small cr-dim">{o.topic}</div>
        </div>
        <div className="cr-op-stars"><Stars n={Math.round(opStars(progress, o) / o.levels.length)} /><span className="cr-small cr-dim">{opStars(progress, o)}/{o.levels.length * 3}</span></div>
      </div>
      {open ? (
        <>
          <div className="cr-brief compact">
            <Oriole size={38} />
            <p>{o.intro}</p>
          </div>
          <ol className="cr-levels">
            {o.levels.map((l) => {
              const lo = levelOpen(progress, l);
              const st = progress.levels[l.id];
              const Icon = MODE_ICON[l.mode];
              return (
                <li key={l.id}>
                  <button type="button" disabled={!lo} className={`cr-level${st?.solved ? ' solved' : ''}${l.big ? ' big' : ''}`} onClick={() => onOpenLevel(l.id)}>
                    <span className="cr-level-n">{l.big ? <Crosshair size={14} /> : l.index + 1}</span>
                    <span className="cr-level-main">
                      <span className="cr-level-name">{lo ? l.title : '█████ ███'}</span>
                      <span className="cr-level-meta"><Icon size={11} /> {MODE_LABEL[l.mode]} · {l.lesson.title}</span>
                    </span>
                    <span className="cr-level-end">
                      {!lo ? <Lock size={14} /> : st?.solved ? <><Stars n={st.stars} size={12} /><RotateCcw size={13} className="cr-dim" /></> : <Play size={14} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <div className="cr-locked-op">
          <Lock size={22} />
          <p>Close Operation {OPS[o.n - 2].city} to decrypt this file.</p>
          <div className="cr-redact"><span /><span /><span style={{ width: '60%' }} /></div>
        </div>
      )}
    </motion.div>
  );
}
