import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Map, RotateCcw } from 'lucide-react';
import { Stars, CountUp, Typed, Portrait } from './Bits.jsx';
import { sfx } from '../audio.js';

export default function SolvedScene({ reward, caseDef, district, onNext, onMap, onReplay, hasNext }) {
  useEffect(() => {
    const t1 = setTimeout(() => sfx.stamp(), 380);
    const ts = Array.from({ length: reward.stars }, (_, i) => setTimeout(() => sfx.star(i), 900 + i * 350));
    const tb = reward.earned?.length ? setTimeout(() => sfx.badge(), 2100) : null;
    return () => { clearTimeout(t1); ts.forEach(clearTimeout); if (tb) clearTimeout(tb); };
  }, [reward]);

  const big = !!caseDef.big;
  const { rankAfter, rankBefore } = reward;
  const rankedUp = rankAfter.index > rankBefore.index;

  return (
    <motion.div className="dn-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        className={`dn-solved${big ? ' is-big' : ''}`}
        style={{ '--accent': district.neon }}
        initial={{ y: 30, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        role="dialog"
        aria-label="Case solved"
      >
        <div className="dn-solved-photo">
          <Portrait who={big ? 'suspect' : 'chief'} size={108} />
          <div className="dn-solved-photo-caption">{big ? (caseDef.culprit === 'clean' ? 'BOOKS BALANCED' : caseDef.culprit) : caseDef.title}</div>
          <motion.div
            className="dn-stamp"
            initial={{ scale: 2.6, opacity: 0, rotate: -24 }}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            transition={{ delay: 0.35, duration: 0.25, ease: [0.2, 1.4, 0.4, 1] }}
          >
            {reward.gaveUp ? 'CLOSED BY CHIEF' : big ? 'CASE CLOSED' : 'SOLVED'}
          </motion.div>
        </div>
        <div className="dn-solved-body">
          <div className="dn-kicker">{district.name} · {big ? 'Big case' : `Case ${district.n}-${caseDef.index + 1}`}</div>
          <h2 className="dn-solved-title">{caseDef.title}</h2>
          <div className="dn-solved-stars"><Stars n={reward.stars} size={34} animate /></div>
          <div className="dn-solved-xp">
            <span className="dn-xp-plus">+<CountUp to={reward.gain} delay={900} /> XP</span>
            {reward.gain < reward.xp && <span className="dn-dim"> (best run already paid {reward.xp - reward.gain})</span>}
            {reward.hints > 0 && !reward.gaveUp && <span className="dn-dim"> · {reward.hints} hint{reward.hints > 1 ? 's' : ''} used</span>}
            {reward.elapsed != null && big && !reward.gaveUp && <span className="dn-dim"> · {Math.floor(reward.elapsed / 60)}m {Math.round(reward.elapsed % 60)}s</span>}
          </div>
          <div className="dn-solved-rank">
            <div className="dn-rank-line">
              <span>{rankedUp ? `Promoted to ${rankAfter.rank.name}!` : rankAfter.rank.name}</span>
              {rankAfter.next && <span className="dn-dim">{rankAfter.next.name} at {rankAfter.next.xp.toLocaleString()} XP</span>}
            </div>
            <div className="dn-meter dn-meter--xp"><motion.div initial={{ width: `${rankBefore.pct * 100}%` }} animate={{ width: `${rankAfter.pct * 100}%` }} transition={{ delay: 1, duration: 1 }} /></div>
          </div>
          {reward.earned?.length > 0 && (
            <div className="dn-solved-badges">
              {reward.earned.map((b, i) => (
                <motion.div key={b.id} className="dn-badge-chip" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2 + i * 0.15, type: 'spring' }}>
                  <span>{b.icon}</span> {b.name} <span className="dn-dim">+{b.xp}</span>
                </motion.div>
              ))}
            </div>
          )}
          <p className="dn-debrief"><Typed text={caseDef.debrief} speed={14} /></p>
          {reward.stars < 3 && (
            <p className="dn-dim dn-small">
              {reward.gaveUp ? 'Replay it on your own for full credit.' : reward.hints > 0 ? 'Solve it with no hints for 3 stars.' : 'Prove it in 2 submissions or fewer for 3 stars.'}
            </p>
          )}
          <div className="dn-solved-actions">
            {hasNext && <button className="dn-btn dn-btn--primary" onClick={onNext} autoFocus>Next case <ArrowRight size={16} /></button>}
            <button className="dn-btn" onClick={onMap}><Map size={16} /> City map</button>
            {reward.stars < 3 && <button className="dn-btn dn-btn--ghost" onClick={onReplay}><RotateCcw size={16} /> Replay</button>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
