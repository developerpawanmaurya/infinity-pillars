import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Check } from 'lucide-react';
import { PIERS, levelKind } from '../data/levels.js';
import { UPGRADES, pierOpen, pierStars } from '../state/progress.js';
import { Stars } from './Bits.jsx';

const KIND = { cli: 'docker CLI', dockerfile: 'Dockerfile', compose: 'compose', kubernetes: 'kubectl' };

function Harbor({ progress }) {
  const has = (id) => !!progress.upgrades[id];
  const delivered = Object.values(progress.levels).filter((l) => l.solved).length;
  const stack = Array.from({ length: Math.min(24, delivered) }, (_, i) => i);
  const colors = ['#F2B134', '#E5534B', '#3FB950', '#5EC8F2', '#B48EAD', '#E58E26', '#22B5A3', '#8E7CC3'];
  return (
    <svg className="hb-harbor" viewBox="0 0 800 200" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="hbsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0E3556" /><stop offset="1" stopColor="#071A2C" /></linearGradient>
      </defs>
      <rect width="800" height="200" fill="url(#hbsea)" />
      <circle cx="90" cy="40" r="22" fill="#F4F0D8" opacity="0.9" /><circle cx="100" cy="36" r="20" fill="#0E3556" />
      <path d="M0 150 q50 -8 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 v50 h-800z" fill="#0A2A47" className="hb-wave" />
      <rect x="0" y="150" width="800" height="14" fill="#2A3B4C" /><rect x="0" y="164" width="800" height="36" fill="#1A2733" />
      {stack.map((i) => <rect key={i} x={30 + (i % 8) * 36} y={140 - Math.floor(i / 8) * 17} width="33" height="15" rx="2" fill={colors[i % colors.length]} opacity="0.95" />)}
      <g>
        <rect x="360" y="60" width="6" height="90" fill="#FFB547" /><rect x="360" y="60" width="130" height="6" fill="#FFB547" />
        <path d="M485 66 v28" stroke="#C7D3DE" /><rect x="478" y="94" width="14" height="9" fill="#E5534B" className="hb-hook" />
        {has('crane') && <><rect x="420" y="80" width="5" height="70" fill="#FFB547" /><rect x="420" y="80" width="90" height="5" fill="#FFB547" /></>}
      </g>
      {has('warehouse') && <g><rect x="560" y="106" width="110" height="44" fill="#31506B" /><path d="M552 108 l63 -24 l63 24z" fill="#243C52" />{[0, 1, 2].map((i) => <rect key={i} x={572 + i * 32} y="122" width="22" height="28" fill="#162534" />)}</g>}
      {has('tower') && <g><rect x="690" y="70" width="12" height="80" fill="#5B7388" /><rect x="682" y="56" width="28" height="18" fill="#9FC6E4" /><circle cx="696" cy="52" r="3" fill="#E5534B" className="hb-blink" /></g>}
      {has('lighthouse') && <g><path d="M752 150 l8 -70 h14 l8 70z" fill="#F3F6F8" /><rect x="758" y="86" width="22" height="8" fill="#E5534B" /><rect x="758" y="108" width="22" height="8" fill="#E5534B" /><rect x="762" y="66" width="14" height="14" fill="#FFD27A" className="hb-blink" /></g>}
      {has('tug') && <g className="hb-tug"><path d="M240 160 h50 l-8 14 h-34z" fill="#E58E26" /><rect x="256" y="146" width="16" height="14" fill="#F3F6F8" /></g>}
      {has('ship') && <g className="hb-flag"><path d="M160 150 h210 l-20 26 h-170z" fill="#14324A" stroke="#5EC8F2" />{colors.map((c, i) => <rect key={c} x={196 + (i % 4) * 36} y={130 - Math.floor(i / 4) * 18} width="33" height="16" rx="2" fill={c} />)}</g>}
      {has('lights') && Array.from({ length: 12 }, (_, i) => <circle key={i} cx={20 + i * 66} cy="154" r="3" fill="#FFD27A" className="hb-blink" style={{ animationDelay: `${i * 0.2}s` }} />)}
      {has('gulls') && [0, 1, 2].map((i) => <path key={i} d={`M${150 + i * 90} ${40 + i * 8} q6 -8 12 0 q6 -8 12 0`} stroke="#E6EEF5" fill="none" strokeWidth="1.6" className="hb-gull" style={{ animationDelay: `${i * 1.2}s` }} />)}
      {has('fireworks') && delivered > 0 && [0, 1].map((i) => <circle key={i} cx={300 + i * 200} cy="40" r="3" fill="#FFB547" className="hb-fw" style={{ animationDelay: `${i * 1.3}s` }} />)}
    </svg>
  );
}

export default function PortMap({ progress, currentId, onOpen, onShop, name, maxStars }) {
  const done = Object.values(progress.levels).filter((l) => l.solved).length;
  const total = PIERS.reduce((s, p) => s + p.levels.length, 0);
  return (
    <div className="hb-map">
      <div className="hb-map-head">
        <div>
          <div className="hb-kicker">Port Meridian · {done} of {total} contracts delivered</div>
          <h1 className="hb-page-title">{name ? `Welcome back, ${name}` : 'The port'}</h1>
          <p className="hb-dim">Eight piers take you from your first docker run to commanding a Kubernetes fleet. Deliver a pier's big contract to open the next one.</p>
        </div>
        <button type="button" className="hb-btn hb-btn--ghost" onClick={onShop}>Port upgrades ({Object.keys(progress.upgrades).length}/{UPGRADES.length})</button>
      </div>
      <Harbor progress={progress} />
      <div className="hb-piers">
        {PIERS.map((p) => {
          const open = pierOpen(progress, p);
          const cleared = p.levels.filter((l) => progress.levels[l.id]?.solved).length;
          return (
            <motion.section key={p.id} className={`hb-pier${open ? '' : ' is-locked'}`} style={{ '--pc': p.color }} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}>
              <header>
                <span className="hb-pier-n">{p.n}</span>
                <div><h2>{p.name}</h2><small>{p.topic}</small></div>
                <span className="hb-pier-prog">{open ? <>{cleared}/5 <Stars n={Math.round(pierStars(progress, p) / 5)} size={12} /></> : <Lock size={15} />}</span>
              </header>
              <div className="hb-contracts">
                {p.levels.map((l) => {
                  const st = progress.levels[l.id];
                  const unlocked = open && (l.index === 0 || progress.levels[p.levels[l.index - 1].id]?.solved || st?.solved);
                  return (
                    <button key={l.id} type="button" disabled={!unlocked} className={`hb-contract${st?.solved ? ' is-done' : ''}${l.id === currentId ? ' is-current' : ''}${l.big ? ' is-big' : ''}`} onClick={() => onOpen(l.id)}>
                      <span className="hb-contract-box">{st?.solved ? <Check size={14} /> : unlocked ? (l.big ? '★' : l.index + 1) : <Lock size={12} />}</span>
                      <span className="hb-contract-body"><b>{l.title}</b><small>{KIND[levelKind(l)]}{l.big ? ' · big contract' : ''}</small></span>
                      {st?.solved && <Stars n={st.stars} size={11} />}
                      {st?.bonus && <span title="Bonus seal">🏅</span>}
                    </button>
                  );
                })}
              </div>
            </motion.section>
          );
        })}
      </div>
    </div>
  );
}
