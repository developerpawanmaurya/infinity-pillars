import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Play, ChevronRight } from 'lucide-react';
import { DECKS } from '../data/decks.js';
import { deckOpen, deckRestored, deckSolved, deckStars, missionOpen } from '../state/progress.js';
import { Stars, Dymo, Lamp, Crt } from './Bits.jsx';

// Where each deck sits in the side elevation (viewBox 1200 x 440).
const ROOMS = {
  d7: { x: 196, y: 158, w: 136, h: 92 },
  d6: { x: 196, y: 258, w: 136, h: 92 },
  d1: { x: 344, y: 150, w: 164, h: 100 },
  d3: { x: 344, y: 258, w: 164, h: 100 },
  d2: { x: 520, y: 146, w: 124, h: 104 },
  d4: { x: 656, y: 144, w: 124, h: 106 },
  d8: { x: 520, y: 258, w: 260, h: 102 },
  d9: { x: 794, y: 172, w: 170, h: 166 },
  d5: { x: 556, y: 40, w: 170, h: 76 },
  d10: { x: 1016, y: 36, w: 168, h: 76 },
};

const HULL = 'M150 150 L520 136 L800 140 Q1010 150 1120 255 Q1010 360 800 370 L520 374 L150 360 Q132 255 150 150 Z';

export function ShipMap({ progress, selected, onSelect, motionOn }) {
  const restored = (d) => deckRestored(progress, d);
  const reactor = restored(DECKS[5]);
  const beacon = restored(DECKS[9]);
  const lit = DECKS.filter(restored).length;
  const current = DECKS.find((d) => deckOpen(progress, d) && !restored(d));
  return (
    <div className="gh-schematic-frame gh-hw gh-hw--olive">
      <div className="gh-schematic-head">
        <Dymo>Hull schematic · side elevation</Dymo>
        <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="gh-label" style={{ color: '#c7bea6', fontSize: 11 }}>{lit}/10 systems</span>
          {DECKS.map((d) => <Lamp key={d.id} state={restored(d) ? 'green' : d === current ? 'amber' : 'off'} />)}
        </span>
      </div>
      <Crt className="gh-schematic">
        <svg viewBox="0 0 1200 440" role="img" aria-label={`The ISV Halcyon, ${lit} of 10 systems restored`}>
          <defs>
            <pattern id="sx-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#7a5216" strokeWidth="1.2" opacity="0.55" />
            </pattern>
            <filter id="sx-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <clipPath id="sx-hull"><path d={HULL} /></clipPath>
          </defs>

          {/* radar sweep behind everything */}
          <g opacity="0.5">
            {[90, 170, 250].map((r) => <circle key={r} cx="600" cy="230" r={r} className="sx-faint" />)}
            {motionOn && <path d="M600 230 L600 -20 A250 250 0 0 1 777 53 Z" fill="rgba(255,181,61,0.08)" className="sx-sweep" />}
          </g>

          <g filter="url(#sx-glow)">
            {/* engines */}
            <path d="M150 196 L96 206 L96 304 L150 314" className="sx-line" />
            <path d="M96 222 L70 226 L70 284 L96 288" className="sx-line" />
            {reactor && (
              <g className={motionOn ? 'sx-thrust' : ''}>
                <path d="M70 232 L8 244 L22 255 L8 266 L70 278" className="sx-line" style={{ stroke: '#ffd88a' }} />
                <path d="M70 244 L36 255 L70 266" className="sx-line" style={{ stroke: '#ffd88a' }} />
              </g>
            )}
            {/* hull, ribs and keel */}
            <path d={HULL} className="sx-line" strokeWidth="2" />
            <g clipPath="url(#sx-hull)">
              {Array.from({ length: 24 }, (_, i) => <line key={i} x1={170 + i * 40} y1="120" x2={170 + i * 40} y2="390" className="sx-faint" />)}
              <line x1="140" y1="254" x2="1120" y2="254" className="sx-faint" strokeDasharray="10 6" />
            </g>
            {/* comms mast and the beacon on its tether */}
            <path d="M600 137 L610 116 L672 116 L682 137" className="sx-line" />
            <path d="M960 168 C1010 140 1030 120 1040 100" className="sx-line" strokeDasharray="5 6" opacity={beacon ? 1 : 0.5} />
            {beacon && motionOn && [0, 1].map((i) => <circle key={i} cx="1108" cy="75" r="30" fill="none" stroke="#ffd88a" className="sx-ping" style={{ animationDelay: `${i * 1.3}s` }} />)}
            {/* nose windows light up with the bridge */}
            {[0, 1, 2].map((i) => <path key={i} d={`M${990 + i * 30} ${226 + i * 5} h18 v${58 - i * 10} h-18 z`} className="sx-line" style={restored(DECKS[8]) ? { fill: 'rgba(255,216,138,0.55)' } : undefined} />)}
          </g>

          {DECKS.map((d) => {
            const r = ROOMS[d.id];
            const open = deckOpen(progress, d);
            const done = restored(d);
            const sel = selected === d.id;
            const solved = deckSolved(progress, d);
            const cls = `sx-deck${done ? ' is-done' : open ? ' is-open' : ' is-locked'}${sel ? ' is-sel' : ''}`;
            return (
              <g
                key={d.id}
                className={cls}
                onClick={() => onSelect(d.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(d.id); } }}
                aria-label={`Deck ${d.n}, ${d.name}: ${done ? 'online' : open ? 'offline, open' : 'sealed'}`}
              >
                <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="3" className="sx-room" />
                <text x={r.x + 10} y={r.y + 30} className="sx-n">{String(d.n).padStart(2, '0')}</text>
                <text x={r.x + 10} y={r.y + 50} className="sx-label">{d.name.toUpperCase()}</text>
                <text x={r.x + 10} y={r.y + 66} className="sx-small">{done ? `${d.system.toUpperCase()} ONLINE` : open ? `${d.system.toUpperCase()} OFFLINE` : 'SEALED'}</text>
                <g className="sx-pips" transform={`translate(${r.x + r.w - 10 - 5 * 9} ${r.y + 12})`}>
                  {d.missions.map((m, i) => <rect key={m.id} x={i * 9} y="0" width="7" height="7" className={i < solved ? 'is-on' : ''} />)}
                </g>
                {open && !done && (
                  <g transform={`translate(${r.x + r.w - 22} ${r.y + r.h - 22})`} className={motionOn ? 'sx-you' : ''}>
                    <circle r="6" fill="#ffd88a" />
                    <circle r="11" fill="none" stroke="#ffd88a" strokeWidth="1.4" />
                  </g>
                )}
              </g>
            );
          })}

          {/* drafting notes */}
          <g className="sx-small" opacity="0.8">
            <line x1="150" y1="404" x2="1120" y2="404" className="sx-faint" />
            <line x1="150" y1="396" x2="150" y2="412" className="sx-faint" />
            <line x1="1120" y1="396" x2="1120" y2="412" className="sx-faint" />
            <text x="635" y="426" textAnchor="middle" className="sx-small">ISV HALCYON · SURVEY CLASS · LOA 212 M</text>
            <text x="1150" y="262" className="sx-small">FWD</text>
            <text x="30" y="380" className="sx-small">AFT</text>
          </g>
        </svg>
      </Crt>
      <div className="gh-schematic-foot">
        <span><Lamp state="green" /> online</span>
        <span><Lamp state="amber" /> offline, open</span>
        <span><Lamp /> sealed</span>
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
    <motion.aside key={d.id} className="gh-dossier gh-hw" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
      <div className="gh-dossier-top">
        <Dymo tilt>Deck {String(d.n).padStart(2, '0')}</Dymo>
        <span className="gh-label" style={{ color: '#6c6553', fontSize: 12 }}>★ {deckStars(progress, d)}/{d.missions.length * 3}</span>
      </div>
      <h2>{d.name}</h2>
      <p>{d.blurb}</p>
      <div className="gh-dossier-status">
        <Lamp state={done ? 'green' : open ? 'amber' : 'off'} />
        <span className="gh-grow">{d.system}: {done ? 'online' : open ? 'offline' : 'sealed'}</span>
        {!open && <Lock size={14} />}
      </div>
      {!open && <p className="gh-small">Restore deck {d.n - 1} ({DECKS[d.n - 2].system.toLowerCase()}) to unseal this one.</p>}
      <ol className="gh-cartridges">
        {d.missions.map((m) => {
          const mo = missionOpen(progress, m);
          const st = progress.missions[m.id];
          return (
            <li key={m.id}>
              <button className={`gh-cart${st?.solved ? ' is-done' : ''}${mo ? '' : ' is-locked'}${m.big ? ' is-big' : ''}`} disabled={!mo} onClick={() => onOpen(m.id)}>
                <span className="gh-cart-id">{m.id}</span>
                <span className="gh-cart-name">{m.big && <small>System restore</small>}{m.title}</span>
                <span className="gh-cart-end">{st?.solved ? <Stars n={st.stars} size={13} /> : mo ? <ChevronRight size={18} /> : <Lock size={14} />}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {next && (
        <button className="gh-key gh-key--go" onClick={() => onOpen(next.id)}>
          <Play size={15} /> {progress.missions[d.missions[0].id]?.solved ? 'Continue' : 'Board'}: {next.title}
        </button>
      )}
      {done && !next && <p className="gh-small" style={{ margin: 0 }}>Every mission on this deck is done. Replay any of them for more stars.</p>}
    </motion.aside>
  );
}
